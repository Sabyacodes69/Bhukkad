from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.database import get_db
from app.dependencies import require_admin
from app.models import Restaurant, User
from app.schemas import RestaurantCreate, RestaurantStatusUpdate
from app.security import hash_password
from app.services import slugify, new_restaurant_code, new_temp_password

router = APIRouter(prefix="/api/v1/admin", tags=["Super Admin"])

@router.post("/restaurants")
def create_restaurant(data: RestaurantCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    email = data.owner_email.lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="Owner email already registered")
    base = slugify(data.name); slug = base; i = 2
    while db.scalar(select(Restaurant).where(Restaurant.slug == slug)):
        slug = f"{base}-{i}"; i += 1
    code = new_restaurant_code()
    while db.scalar(select(Restaurant).where(Restaurant.restaurant_code == code)):
        code = new_restaurant_code()
    password = new_temp_password()
    restaurant = Restaurant(restaurant_code=code, name=data.name.strip(), slug=slug,
        owner_name=data.owner_name.strip(), owner_email=email, phone=data.phone.strip())
    db.add(restaurant); db.flush()
    db.add(User(email=email, password_hash=hash_password(password), full_name=data.owner_name.strip(),
        role="owner", restaurant_id=restaurant.id))
    db.commit()
    return {"restaurant_id": code, "restaurant_name": restaurant.name, "slug": slug,
            "owner_email": email, "temporary_password": password,
            "public_order_url": f"{__import__('app.config', fromlist=['settings']).settings.public_base_url}/order/{slug}",
            "message": "Save the temporary password now; it is shown only once."}

@router.get("/restaurants")
def list_restaurants(db: Session = Depends(get_db), _: User = Depends(require_admin)):
    rows = db.scalars(select(Restaurant).order_by(Restaurant.created_at.desc())).all()
    return [{"restaurant_id": r.restaurant_code, "name": r.name, "slug": r.slug,
        "owner_name": r.owner_name, "owner_email": r.owner_email, "phone": r.phone,
        "is_active": r.is_active, "created_at": r.created_at} for r in rows]

@router.patch("/restaurants/{restaurant_code}/status")
def set_status(restaurant_code: str, data: RestaurantStatusUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    row = db.scalar(select(Restaurant).where(Restaurant.restaurant_code == restaurant_code))
    if not row: raise HTTPException(status_code=404, detail="Restaurant not found")
    row.is_active = data.is_active; db.commit()
    return {"restaurant_id": row.restaurant_code, "is_active": row.is_active}
