# Cafe QR POS — Full MVP (Levels 1–6)

A multi-restaurant QR ordering and takeaway POS starter:
- Super Admin creates and manages restaurant accounts.
- Each restaurant has a unique Restaurant ID and owner password.
- Restaurant owners manage categories, menu items, availability, orders and reports.
- Each restaurant has a public QR ordering URL; customers do not log in.
- Owners can upload JPEG, PNG, or WebP menu images (up to 8 MB), edit menu items, and filter orders by status.
- Orders are stored in PostgreSQL and scoped to the correct restaurant.
- Customer WhatsApp confirmation is sent when WhatsApp Cloud API credentials are configured.
- Payment is collected at pickup: Cash or UPI. This app records the selected method; it does not process UPI payments.

## Stack
- API: Python 3.11+, FastAPI, SQLAlchemy 2, PostgreSQL
- Frontend: React 18 + Vite
- Auth: JWT + Argon2 password hashing
- QR: `qrcode` generated as a public URL

## Run locally

### A. PostgreSQL
Create an empty database:
```sql
CREATE DATABASE cafe_qr_pos;
```

### B. Backend
```bash
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS/Linux
source .venv/bin/activate
pip install -r requirements.txt
```
Copy `.env.example` to `.env`, then set a strong `JWT_SECRET_KEY`, database URL and Super Admin credentials.
```bash
python -m app.seed
uvicorn app.main:app --reload
```
API docs: http://127.0.0.1:8000/docs

### C. Frontend
In a second terminal:
```bash
cd frontend
npm install
```
Copy `.env.example` to `.env` if the API is not running at `http://127.0.0.1:8000`.
```bash
npm run dev
```
Open http://localhost:5173

## First use
1. Sign in to the frontend using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from backend `.env`.
2. Create a restaurant. The API returns a Restaurant ID and one-time temporary password. Save it and share it securely with the owner.
3. Owner signs in with Restaurant ID + password.
4. Owner adds categories and menu items, then downloads the QR code.
5. Customer scans the QR, adds items, enters name/mobile and places a takeaway order without creating an account.
6. Owner updates order status. Customer can track using the order ID and public tracking token.

Uploaded menu images are normalized to JPEG and stored in `backend/uploads`, then served from `/uploads`. Keep this directory on persistent storage when deploying the backend.

## WhatsApp setup
Configure in backend `.env`:
- `WHATSAPP_ACCESS_TOKEN`
- `WHATSAPP_PHONE_NUMBER_ID`
- `WHATSAPP_API_VERSION` (default `v21.0`)
- `WHATSAPP_TEMPLATE_NAME` (approved template name)
- `WHATSAPP_STATUS_TEMPLATE_NAME` (default `order_status_update`; approved template name)
- `WHATSAPP_TEMPLATE_LANGUAGE` (default `en`)

The order confirmation uses the existing approved template with body parameters: customer name, order code, total amount, and restaurant name. For order updates, create and approve a Utility template named `order_status_update` (or set `WHATSAPP_STATUS_TEMPLATE_NAME`) with this body:

```text
Hi {{1}}, order {{2}} update from {{3}}: {{4}} Items: {{5}}. Total: {{6}}. Details: {{7}}. Call {{8}} for help.
```

Its parameters are customer name, order code, restaurant name, the drafted order-type-specific status message, item summary, total, customer notes, and restaurant phone. Updates are sent when an owner changes the order to accepted, preparing, ready, completed, or cancelled. The existing POS statuses map delivery `ready` to “packed and ready for dispatch” and `completed` to “delivered”; pickup times, delivery-person assignments, and a separate delay status are not currently stored. If credentials are absent, orders still save successfully and notification status is recorded as `not_configured`. Never put the WhatsApp token in frontend code.

## Payment
Customer chooses `cash` or `upi_at_pickup`. The owner confirms payment after pickup. No online payment gateway is connected.

## Main API routes
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `POST /api/v1/admin/restaurants`
- `GET /api/v1/admin/restaurants`
- `PATCH /api/v1/admin/restaurants/{restaurant_code}/status`
- `GET/POST /api/v1/owner/categories`
- `GET/POST /api/v1/owner/menu`
- `POST /api/v1/owner/menu/images`
- `PATCH/DELETE /api/v1/owner/menu/{item_id}`
- `GET /api/v1/owner/qr`
- `GET /api/v1/owner/orders?status={new|accepted|preparing|ready|completed|cancelled}`
- `PATCH /api/v1/owner/orders/{order_id}/status`
- `PATCH /api/v1/owner/orders/{order_id}/payment`
- `GET /api/v1/owner/reports/summary`
- `GET /api/v1/public/restaurants/{slug}/menu`
- `POST /api/v1/public/restaurants/{slug}/orders`
- `GET /api/v1/public/orders/{order_code}?token=...`
- `GET /uploads/{filename}`

## Important production checklist
This is a functional MVP codebase, not a certified production deployment. Before public launch:
- Use HTTPS and secure secret management.
- Store `backend/uploads` on persistent storage or move uploads to an object-storage service.
- Replace development `create_all` with Alembic migrations.
- Add automated tests, rate limiting, audit logs and monitoring.
- Configure backups and restore testing.
- Add owner password change/reset and forced change of temporary passwords.
- Review local privacy, consumer, tax and food-business requirements.
- Configure an approved WhatsApp template and verify opt-in/notification policies.
- Add CAPTCHA/abuse protection and request throttling to public order endpoints.
- Review CORS, database permissions and deployment configuration.
