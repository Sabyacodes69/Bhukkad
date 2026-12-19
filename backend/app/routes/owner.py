from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from calendar import monthrange
from datetime import datetime, timedelta, timezone
from typing import Literal
from app.database import get_db
from app.dependencies import require_owner
from app.models import User, Category, MenuItem, Order, OrderItem, RestaurantOrderSettings
from app.schemas import CategoryCreate, MenuItemCreate, MenuItemUpdate, OrderStatusUpdate, PaymentUpdate, OrderTypeSettingsUpdate
from app.config import settings, UPLOAD_DIR
from app.services import send_whatsapp_status_update
import qrcode, io, base64
from uuid import uuid4

router = APIRouter(prefix="/api/v1/owner", tags=["Restaurant Owner"])

def subtract_months(value: datetime, months: int) -> datetime:
    month_index = value.month - 1 - months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    day = min(value.day, monthrange(year, month)[1])
    return value.replace(year=year, month=month, day=day)

@router.get("/dashboard")
def dashboard(period: Literal["today", "weekly", "monthly", "six_months", "one_year"] = "today",
              db: Session = Depends(get_db), user: User = Depends(require_owner)):
    rid = user.restaurant_id
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    period_start = {
        "today": today_start,
        "weekly": today_start - timedelta(days=now.weekday()),
        "monthly": today_start.replace(day=1),
        "six_months": subtract_months(now, 6),
        "one_year": subtract_months(now, 12),
    }[period]
    orders = db.scalar(select(func.count(Order.id)).where(
        Order.restaurant_id == rid, Order.created_at >= period_start, Order.created_at <= now)) or 0
    revenue = db.scalar(select(func.coalesce(func.sum(Order.total), 0)).where(
        Order.restaurant_id == rid, Order.created_at >= period_start, Order.created_at <= now,
        Order.payment_status == "paid")) or 0
    orders_today = db.scalar(select(func.count(Order.id)).where(
        Order.restaurant_id == rid, Order.created_at >= today_start, Order.created_at <= now)) or 0
    revenue_today = db.scalar(select(func.coalesce(func.sum(Order.total), 0)).where(
        Order.restaurant_id == rid, Order.created_at >= today_start, Order.created_at <= now,
        Order.payment_status == "paid")) or 0
    pending = db.scalar(select(func.count(Order.id)).where(Order.restaurant_id == rid, Order.status.in_(["new","accepted","preparing","ready"]))) or 0
    return {"restaurant_id": user.restaurant.restaurant_code, "restaurant_name": user.restaurant.name,
            "period": period, "orders_count": orders, "revenue": float(revenue),
            "orders_today": orders_today, "revenue_today": float(revenue_today), "pending_orders": pending}

def order_type_settings_dict(row: RestaurantOrderSettings | None):
    return {
        "takeaway_enabled": row.takeaway_enabled if row else True,
        "dine_in_enabled": row.dine_in_enabled if row else True,
        "delivery_enabled": row.delivery_enabled if row else True,
    }

@router.get("/settings/order-types")
def get_order_type_settings(db: Session = Depends(get_db), user: User = Depends(require_owner)):
    row = db.get(RestaurantOrderSettings, user.restaurant_id)
    return order_type_settings_dict(row)

@router.put("/settings/order-types")
def update_order_type_settings(data: OrderTypeSettingsUpdate, db: Session = Depends(get_db), user: User = Depends(require_owner)):
    row = db.get(RestaurantOrderSettings, user.restaurant_id)
    if row is None:
        row = RestaurantOrderSettings(restaurant_id=user.restaurant_id)
        db.add(row)
    row.takeaway_enabled = data.takeaway_enabled
    row.dine_in_enabled = data.dine_in_enabled
    row.delivery_enabled = data.delivery_enabled
    db.commit()
    db.refresh(row)
    return order_type_settings_dict(row)

@router.get("/categories")
def categories(db: Session = Depends(get_db), user: User = Depends(require_owner)):
    rows = db.scalars(select(Category).where(Category.restaurant_id == user.restaurant_id).order_by(Category.sort_order, Category.name)).all()
    return [{"id": c.id, "name": c.name, "is_active": c.is_active} for c in rows]

@router.post("/categories")
def create_category(data: CategoryCreate, db: Session = Depends(get_db), user: User = Depends(require_owner)):
    exists = db.scalar(select(Category).where(Category.restaurant_id == user.restaurant_id, func.lower(Category.name) == data.name.lower()))
    if exists: raise HTTPException(status_code=409, detail="Category already exists")
    row = Category(restaurant_id=user.restaurant_id, name=data.name.strip())
    db.add(row); db.commit(); db.refresh(row)
    return {"id": row.id, "name": row.name}

@router.get("/menu")
def menu(db: Session = Depends(get_db), user: User = Depends(require_owner)):
    rows = db.scalars(select(MenuItem).where(MenuItem.restaurant_id == user.restaurant_id).order_by(MenuItem.created_at.desc())).all()
    return [menu_dict(m) for m in rows]

def menu_dict(m):
    return {"id": m.id, "name": m.name, "description": m.description, "image_url": m.image_url,
            "price": float(m.price), "category_id": m.category_id, "is_available": m.is_available}

@router.post("/menu/images")
async def upload_menu_image(request: Request, file: UploadFile = File(...),
                            _user: User = Depends(require_owner)):
    max_size = 8 * 1024 * 1024
    content = await file.read(max_size + 1)
    await file.close()
    if not content:
        raise HTTPException(status_code=400, detail="Choose an image to upload")
    if len(content) > max_size:
        raise HTTPException(status_code=413, detail="Image must be 8 MB or smaller")

    try:
        with Image.open(io.BytesIO(content)) as image:
            if image.format not in {"JPEG", "PNG", "WEBP"}:
                raise HTTPException(status_code=400, detail="Upload a JPEG, PNG, or WebP image")
            if image.width > 8000 or image.height > 8000 or image.width * image.height > 40_000_000:
                raise HTTPException(status_code=413, detail="Image dimensions are too large")
            image.verify()

        with Image.open(io.BytesIO(content)) as image:
            image = ImageOps.exif_transpose(image)
            image.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
            if "A" in image.getbands() or "transparency" in image.info:
                rgba = image.convert("RGBA")
                processed = Image.new("RGB", rgba.size, "white")
                processed.paste(rgba, mask=rgba.getchannel("A"))
            else:
                processed = image.convert("RGB")
            filename = f"{uuid4().hex}.jpg"
            processed.save(UPLOAD_DIR / filename, format="JPEG", quality=85, optimize=True)
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise HTTPException(status_code=400, detail="The uploaded file is not a valid image") from exc

    image_url = str(request.url_for("uploads", path=filename))
    return {"image_url": image_url}

@router.post("/menu")
def create_menu_item(data: MenuItemCreate, db: Session = Depends(get_db), user: User = Depends(require_owner)):
    if data.category_id:
        cat = db.scalar(select(Category).where(Category.id == data.category_id, Category.restaurant_id == user.restaurant_id))
        if not cat: raise HTTPException(status_code=400, detail="Invalid category")
    row = MenuItem(restaurant_id=user.restaurant_id, **data.model_dump())
    db.add(row); db.commit(); db.refresh(row)
    return menu_dict(row)

@router.patch("/menu/{item_id}")
def update_menu_item(item_id: int, data: MenuItemUpdate, db: Session = Depends(get_db), user: User = Depends(require_owner)):
    row = db.scalar(select(MenuItem).where(MenuItem.id == item_id, MenuItem.restaurant_id == user.restaurant_id))
    if not row: raise HTTPException(status_code=404, detail="Menu item not found")
    values = data.model_dump(exclude_unset=True)
    if values.get("category_id"):
        cat = db.scalar(select(Category).where(Category.id == values["category_id"], Category.restaurant_id == user.restaurant_id))
        if not cat: raise HTTPException(status_code=400, detail="Invalid category")
    for key, value in values.items(): setattr(row, key, value)
    db.commit(); db.refresh(row)
    return menu_dict(row)

@router.delete("/menu/{item_id}")
def delete_menu_item(item_id: int, db: Session = Depends(get_db), user: User = Depends(require_owner)):
    row = db.scalar(select(MenuItem).where(MenuItem.id == item_id, MenuItem.restaurant_id == user.restaurant_id))
    if not row: raise HTTPException(status_code=404, detail="Menu item not found")
    db.delete(row); db.commit()
    return {"message": "Menu item deleted"}

@router.get("/qr")
def get_qr(user: User = Depends(require_owner)):
    url = f"{settings.public_base_url}/order/{user.restaurant.slug}"
    img = qrcode.make(url); buffer = io.BytesIO(); img.save(buffer, format="PNG")
    encoded = base64.b64encode(buffer.getvalue()).decode()
    return {"restaurant_id": user.restaurant.restaurant_code, "url": url, "qr_data_url": f"data:image/png;base64,{encoded}"}

@router.get("/orders")
def orders(status: str | None = None, db: Session = Depends(get_db), user: User = Depends(require_owner)):
    query = select(Order).where(Order.restaurant_id == user.restaurant_id).order_by(Order.created_at.desc()).limit(200)
    if status: query = query.where(Order.status == status)
    rows = db.scalars(query).all()
    return [order_dict(o) for o in rows]

def order_dict(o):
    return {"id": o.id, "order_code": o.order_code, "customer_name": o.customer_name,
        "customer_phone": o.customer_phone, "notes": o.notes, "order_type": o.order_type, "status": o.status,
        "payment_method": o.payment_method, "payment_status": o.payment_status,
        "subtotal": float(o.subtotal), "total": float(o.total), "created_at": o.created_at,
        "items": [{"name": i.item_name, "quantity": i.quantity, "unit_price": float(i.unit_price),
                   "line_total": float(i.line_total)} for i in o.items]}

@router.patch("/orders/{order_id}/status")
async def update_order_status(order_id: int, data: OrderStatusUpdate, db: Session = Depends(get_db), user: User = Depends(require_owner)):
    row = db.scalar(select(Order).where(Order.id == order_id, Order.restaurant_id == user.restaurant_id))
    if not row: raise HTTPException(status_code=404, detail="Order not found")
    previous_status = row.status
    row.status = data.status; db.commit()
    if previous_status != row.status:
        await send_whatsapp_status_update(db, row)
    return {"order_code": row.order_code, "status": row.status}

@router.patch("/orders/{order_id}/payment")
def update_payment(order_id: int, data: PaymentUpdate, db: Session = Depends(get_db), user: User = Depends(require_owner)):
    row = db.scalar(select(Order).where(Order.id == order_id, Order.restaurant_id == user.restaurant_id))
    if not row: raise HTTPException(status_code=404, detail="Order not found")
    row.payment_status = data.payment_status; db.commit()
    return {"order_code": row.order_code, "payment_status": row.payment_status}

@router.get("/reports/summary")
def report_summary(db: Session = Depends(get_db), user: User = Depends(require_owner)):
    rid = user.restaurant_id
    total_orders = db.scalar(select(func.count(Order.id)).where(Order.restaurant_id == rid)) or 0
    total_sales = db.scalar(select(func.coalesce(func.sum(Order.total), 0)).where(Order.restaurant_id == rid)) or 0
    paid_sales = db.scalar(select(func.coalesce(func.sum(Order.total), 0)).where(Order.restaurant_id == rid, Order.payment_status == "paid")) or 0
    return {"total_orders": total_orders, "total_sales": float(total_sales), "paid_sales": float(paid_sales)}
