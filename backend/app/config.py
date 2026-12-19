import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

if os.getenv("VERCEL"):
    UPLOAD_DIR = Path("/tmp/bhukkad/uploads")
else:
    UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"

class Settings(BaseSettings):
    app_name: str = "Cafe QR POS"
    database_url: str
    jwt_secret_key: str
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 720
    admin_email: str
    admin_password: str
    frontend_origins: str = "http://localhost:5173"
    public_base_url: str = "http://localhost:5173"
    whatsapp_access_token: str = ""
    whatsapp_phone_number_id: str = ""
    whatsapp_api_version: str = "v21.0"
    whatsapp_template_name: str = "order_confirmation"
    whatsapp_template_language: str = "en"
    whatsapp_status_template_name: str = "order_status_update"
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
