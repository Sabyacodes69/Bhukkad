from sqlalchemy import select
from app.database import Base, engine, SessionLocal
from app.models import User
from app.config import settings
from app.security import hash_password

def main():
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        admin = db.scalar(select(User).where(User.email == settings.admin_email.lower()))
        if admin:
            admin.password_hash = hash_password(settings.admin_password)
            admin.is_active = True
            db.commit()
            print("Super Admin credentials updated.")
            return
        db.add(User(email=settings.admin_email.lower(), password_hash=hash_password(settings.admin_password),
            full_name="Platform Administrator", role="super_admin", restaurant_id=None))
        db.commit()
        print("Super Admin created.")

if __name__ == "__main__": main()
