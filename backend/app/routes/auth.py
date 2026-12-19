from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, Restaurant
from app.schemas import LoginRequest, PasswordChange, TokenResponse
from app.security import verify_password, hash_password, create_access_token
from app.dependencies import current_user

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])

@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    if "@" in data.login_id:
        user = db.scalar(select(User).where(User.email == data.login_id.lower(), User.role == "super_admin"))
    else:
        restaurant = db.scalar(select(Restaurant).where(Restaurant.restaurant_code == data.login_id.upper()))
        user = db.scalar(select(User).where(User.restaurant_id == restaurant.id, User.role == "owner")) if restaurant else None
    if not user or not user.is_active or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid login ID or password")
    if user.restaurant and not user.restaurant.is_active:
        raise HTTPException(status_code=403, detail="Restaurant account is inactive")
    token = create_access_token(user.email, user.role, user.id, user.restaurant_id)
    return TokenResponse(access_token=token, role=user.role, display_name=user.full_name)

@router.get("/me")
def me(user: User = Depends(current_user)):
    return {"id": user.id, "name": user.full_name, "email": user.email, "role": user.role,
            "restaurant_id": user.restaurant.restaurant_code if user.restaurant else None}

@router.patch("/password")
def change_password(data: PasswordChange, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if verify_password(data.new_password, user.password_hash):
        raise HTTPException(status_code=400, detail="New password must be different from the current password")
    user.password_hash = hash_password(data.new_password)
    db.commit()
    return {"message": "Password updated successfully"}
