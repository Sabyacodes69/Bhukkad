import secrets
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Restaurant, MenuItem, Category, Order, OrderItem, RestaurantOrderSettings
from app.schemas import PublicOrderCreate
from app.services import restaurant_or_404, make_order_code

router = APIRouter(prefix="/api/v1/public", tags=["Customer Ordering"])

@router.get("/restaurants/{slug}/menu")
def public_menu(slug: str, db: Session = Depends(get_db)):
    restaurant = restaurant_or_404(db, slug)
    cats = db.scalars(select(Category).where(Category.restaurant_id == restaurant.id, Category.is_active.is_(True))).all()
    items = db.scalars(select(MenuItem).where(MenuItem.restaurant_id == restaurant.id, MenuItem.is_available.is_(True))).all()
    settings = db.get(RestaurantOrderSettings, restaurant.id)
    order_types = [
        name for name, enabled in (
            ("takeaway", settings.takeaway_enabled if settings else True),
            ("dine_in", settings.dine_in_enabled if settings else True),
            ("delivery", settings.delivery_enabled if settings else True),
        ) if enabled
    ]
    return {"restaurant": {"name": restaurant.name, "slug": restaurant.slug},
        "order_types": order_types,
        "categories": [{"id": c.id, "name": c.name} for c in cats],
        "items": [{"id": m.id, "name": m.name, "description": m.description,
                   "image_url": m.image_url, "price": float(m.price), "category_id": m.category_id} for m in items]}

@router.post("/restaurants/{slug}/orders")
async def place_order(slug: str, data: PublicOrderCreate, db: Session = Depends(get_db)):
    restaurant = restaurant_or_404(db, slug)
    settings = db.get(RestaurantOrderSettings, restaurant.id)
    enabled_types = {
        "takeaway": settings.takeaway_enabled if settings else True,
        "dine_in": settings.dine_in_enabled if settings else True,
        "delivery": settings.delivery_enabled if settings else True,
    }
    if not enabled_types[data.order_type]:
        raise HTTPException(status_code=400, detail=f"{data.order_type.replace('_', ' ').title()} ordering is unavailable")
    item_ids = list({line.menu_item_id for line in data.items})
    products = db.scalars(select(MenuItem).where(MenuItem.restaurant_id == restaurant.id,
        MenuItem.id.in_(item_ids), MenuItem.is_available.is_(True))).all()
    by_id = {p.id: p for p in products}
    if len(by_id) != len(item_ids):
        raise HTTPException(status_code=400, detail="One or more items are unavailable. Refresh the menu.")
    subtotal = 0
    line_rows = []
    for line in data.items:
        product = by_id[line.menu_item_id]
        unit = float(product.price); total = unit * line.quantity; subtotal += total
        line_rows.append((product, line.quantity, unit, total))
    order = Order(restaurant_id=restaurant.id, order_code=make_order_code(),
        tracking_token=secrets.token_urlsafe(24), customer_name=data.customer_name.strip(),
        customer_phone=data.customer_phone.strip(), notes=data.notes.strip(),
        order_type=data.order_type, payment_method=data.payment_method, payment_status="pending",
        subtotal=subtotal, total=subtotal, status="new")
    db.add(order); db.flush()
    for product, qty, unit, total in line_rows:
        db.add(OrderItem(order_id=order.id, menu_item_id=product.id, item_name=product.name,
            unit_price=unit, quantity=qty, line_total=total))
    db.commit(); db.refresh(order)
    return {"message": "Order placed successfully", "order_code": order.order_code,
        "tracking_token": order.tracking_token, "total": float(order.total),
        "status": order.status, "order_type": order.order_type,
        "payment_method": order.payment_method, "customer_name": order.customer_name,
        "customer_phone": order.customer_phone, "notes": order.notes,
        "items": [{"name": product.name, "quantity": quantity,
                   "unit_price": unit_price, "line_total": line_total}
                  for product, quantity, unit_price, line_total in line_rows]}

@router.get("/orders/{order_code}")
def track_order(order_code: str, token: str, db: Session = Depends(get_db)):
    order = db.scalar(select(Order).options(joinedload(Order.items)).where(Order.order_code == order_code))
    if not order or not secrets.compare_digest(order.tracking_token, token):
        raise HTTPException(status_code=404, detail="Order not found")
    return {"order_code": order.order_code, "restaurant_name": order.restaurant.name,
        "status": order.status, "order_type": order.order_type, "payment_status": order.payment_status,
        "payment_method": order.payment_method, "total": float(order.total),
        "created_at": order.created_at,
        "items": [{"name": i.item_name, "quantity": i.quantity} for i in order.items]}
