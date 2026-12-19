-- Reference schema: tables are also generated from SQLAlchemy models at startup.
-- In production, manage schema changes with Alembic migrations.
CREATE TABLE restaurants (
 id SERIAL PRIMARY KEY, restaurant_code VARCHAR(24) UNIQUE NOT NULL,
 name VARCHAR(160) NOT NULL, slug VARCHAR(180) UNIQUE NOT NULL,
 owner_name VARCHAR(120) NOT NULL, owner_email VARCHAR(255) NOT NULL,
 phone VARCHAR(20) NOT NULL, is_active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE users (
 id SERIAL PRIMARY KEY, email VARCHAR(255) UNIQUE NOT NULL,
 password_hash VARCHAR(255) NOT NULL, full_name VARCHAR(120) NOT NULL,
 role VARCHAR(30) NOT NULL, restaurant_id INTEGER REFERENCES restaurants(id),
 is_active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE menu_categories (
 id SERIAL PRIMARY KEY, restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
 name VARCHAR(80) NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0, is_active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE menu_items (
 id SERIAL PRIMARY KEY, restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
 category_id INTEGER REFERENCES menu_categories(id) ON DELETE SET NULL, name VARCHAR(140) NOT NULL,
 description TEXT NOT NULL DEFAULT '', image_url VARCHAR(500) NOT NULL DEFAULT '',
 price NUMERIC(10,2) NOT NULL, is_available BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE orders (
 id SERIAL PRIMARY KEY, restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
 order_code VARCHAR(32) UNIQUE NOT NULL, tracking_token VARCHAR(64) UNIQUE NOT NULL,
 customer_name VARCHAR(120) NOT NULL, customer_phone VARCHAR(20) NOT NULL,
 notes TEXT NOT NULL DEFAULT '', order_type VARCHAR(20) NOT NULL DEFAULT 'takeaway',
 status VARCHAR(30) NOT NULL DEFAULT 'new', payment_method VARCHAR(30) NOT NULL,
 payment_status VARCHAR(20) NOT NULL DEFAULT 'pending', subtotal NUMERIC(10,2) NOT NULL,
 total NUMERIC(10,2) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE order_items (
 id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 menu_item_id INTEGER REFERENCES menu_items(id) ON DELETE SET NULL, item_name VARCHAR(140) NOT NULL,
 unit_price NUMERIC(10,2) NOT NULL, quantity INTEGER NOT NULL, line_total NUMERIC(10,2) NOT NULL
);
CREATE TABLE notifications (
 id SERIAL PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 channel VARCHAR(20) NOT NULL DEFAULT 'whatsapp', recipient VARCHAR(30) NOT NULL,
 status VARCHAR(30) NOT NULL, provider_message_id VARCHAR(120) NOT NULL DEFAULT '',
 error_message TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
