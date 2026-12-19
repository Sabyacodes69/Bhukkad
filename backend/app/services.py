import secrets, string, re
import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session
from fastapi import HTTPException
from app.config import settings
from app.models import Restaurant, Notification, Order

def slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-") or "restaurant"

def new_restaurant_code():
    return "RST-" + "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(6))

def new_temp_password():
    return secrets.token_urlsafe(10)

def make_order_code():
    return "ORD-" + "".join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(8))

async def send_whatsapp_template(recipient: str, template_name: str, parameters: list[str]):
    url = f"https://graph.facebook.com/{settings.whatsapp_api_version}/{settings.whatsapp_phone_number_id}/messages"
    payload = {
        "messaging_product": "whatsapp", "to": recipient, "type": "template",
        "template": {
            "name": template_name,
            "language": {"code": settings.whatsapp_template_language},
            "components": [{"type": "body", "parameters": [
                {"type": "text", "text": value} for value in parameters
            ]}]
        }
    }
    status, message_id, error = "failed", "", ""
    try:
        async with httpx.AsyncClient(timeout=12) as client:
            response = await client.post(url, json=payload, headers={"Authorization": f"Bearer {settings.whatsapp_access_token}"})
        response.raise_for_status()
        data = response.json()
        message_id = (data.get("messages") or [{}])[0].get("id", "")
        status = "sent"
    except Exception as exc:
        error = str(exc)[:1000]
    return status, message_id, error

def save_whatsapp_notification(db: Session, order: Order, recipient: str,
                               status: str, message_id: str = "", error: str = ""):
    db.add(Notification(order_id=order.id, recipient=recipient, status=status,
                        provider_message_id=message_id, error_message=error))
    db.commit()

async def send_whatsapp_confirmation(db: Session, order: Order):
    recipient = re.sub(r"\D", "", order.customer_phone)
    if not settings.whatsapp_access_token or not settings.whatsapp_phone_number_id:
        save_whatsapp_notification(db, order, recipient, "not_configured",
                                   error="WhatsApp Cloud API credentials are not configured")
        return
    status, message_id, error = await send_whatsapp_template(
        recipient,
        settings.whatsapp_template_name,
        [order.customer_name, order.order_code, f"₹{float(order.total):.2f}",
         order.restaurant.name]
    )
    save_whatsapp_notification(db, order, recipient, status, message_id, error)

ORDER_TYPE_LABELS = {
    "takeaway": "Takeaway",
    "dine_in": "Dine-in",
    "delivery": "Delivery",
}

ORDER_STATUS_MESSAGES = {
    "takeaway": {
        "accepted": "Your takeaway order is confirmed and will be prepared shortly.",
        "preparing": "Our kitchen is preparing your takeaway order.",
        "ready": "Your takeaway order is ready for pickup.",
        "completed": "Your takeaway order has been collected. Thank you for choosing us! We'd love your feedback.",
        "cancelled": "Your takeaway order has been cancelled. Please contact the restaurant if you need help.",
    },
    "dine_in": {
        "accepted": "Your dine-in order is confirmed.",
        "preparing": "Our kitchen is preparing your dine-in order.",
        "ready": "Your food is ready and will be served shortly.",
        "completed": "Your dine-in order is complete. We hope you enjoyed your meal! We'd love your feedback.",
        "cancelled": "Your dine-in order has been cancelled. Please contact the restaurant if you need help.",
    },
    "delivery": {
        "accepted": "Your delivery order is confirmed.",
        "preparing": "Your delivery order is being prepared.",
        "ready": "Your order is packed and ready for dispatch.",
        "completed": "Your delivery order has been delivered. Thank you for ordering! We'd love your feedback.",
        "cancelled": "Your delivery order has been cancelled. Please contact the restaurant if you need help.",
    },
}

def order_status_message(order: Order) -> str:
    order_type = order.order_type if order.order_type in ORDER_STATUS_MESSAGES else "takeaway"
    return ORDER_STATUS_MESSAGES[order_type][order.status]

def limit_template_parameter(value: str) -> str:
    return value if len(value) <= 900 else value[:897].rstrip() + "..."

def order_status_template_parameters(order: Order) -> list[str]:
    items = ", ".join(f"{item.quantity} x {item.item_name}" for item in order.items)
    return [
        limit_template_parameter(order.customer_name),
        limit_template_parameter(order.order_code),
        limit_template_parameter(order.restaurant.name),
        limit_template_parameter(order_status_message(order)),
        limit_template_parameter(items or "No item details"),
        limit_template_parameter(f"₹{float(order.total):.2f}"),
        limit_template_parameter(order.notes.strip() or "None provided"),
        limit_template_parameter(order.restaurant.phone or "Not available"),
    ]

async def send_whatsapp_status_update(db: Session, order: Order):
    recipient = re.sub(r"\D", "", order.customer_phone)
    if not settings.whatsapp_access_token or not settings.whatsapp_phone_number_id:
        save_whatsapp_notification(db, order, recipient, "not_configured",
                                   error="WhatsApp Cloud API credentials are not configured")
        return

    template_name = settings.whatsapp_status_template_name
    if not template_name:
        save_whatsapp_notification(db, order, recipient, "not_configured",
                                   error="WhatsApp status template is not configured")
        return

    status, message_id, error = await send_whatsapp_template(
        recipient,
        template_name,
        order_status_template_parameters(order)
    )
    save_whatsapp_notification(db, order, recipient, status, message_id, error)

def restaurant_or_404(db: Session, slug: str):
    restaurant = db.scalar(select(Restaurant).where(Restaurant.slug == slug, Restaurant.is_active.is_(True)))
    if not restaurant:
        raise HTTPException(status_code=404, detail="Restaurant not found")
    return restaurant
