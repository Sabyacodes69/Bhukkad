from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User
from app.security import decode_access_token

bearer = HTTPBearer(auto_error=True)

def current_user(credentials: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(get_db)):
    try:
        payload = decode_access_token(credentials.credentials)
        user = db.get(User, int(payload["uid"]))
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired access token")
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Account is inactive or unavailable")
    return user

def require_admin(user: User = Depends(current_user)):
    if user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Super Admin access required")
    return user

def require_owner(user: User = Depends(current_user)):
    if user.role != "owner" or user.restaurant_id is None:
        raise HTTPException(status_code=403, detail="Restaurant Owner access required")
    if not user.restaurant or not user.restaurant.is_active:
        raise HTTPException(status_code=403, detail="Restaurant account is inactive")
    return user
