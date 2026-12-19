from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.config import settings, UPLOAD_DIR
from app.database import Base, engine
from app.routes import auth, admin, owner, public
from app.seed import ensure_super_admin

# Development bootstrap. Use Alembic migrations for production.
Base.metadata.create_all(bind=engine)
ensure_super_admin()
app = FastAPI(title=settings.app_name, version="1.0.0")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
origins = [x.strip() for x in settings.frontend_origins.split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")
app.include_router(auth.router); app.include_router(admin.router)
app.include_router(owner.router); app.include_router(public.router)

@app.get("/health")
def health():
    return {"status": "ok", "app": settings.app_name}
