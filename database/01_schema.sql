-- ============================================================
-- Схема базы данных «Пекарня с доставкой на дом»
-- УП01 + УП11, PostgreSQL 16
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;  -- crypt()/gen_salt() для хеширования паролей

-- 1. Справочник продуктов ------------------------------------
CREATE TABLE products (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE,
    unit            VARCHAR(10)  NOT NULL,                       -- кг, л, шт
    shelf_life_days INTEGER      NOT NULL CHECK (shelf_life_days > 0)
);

-- 2. Поставки -------------------------------------------------
CREATE TABLE supplies (
    id         BIGSERIAL PRIMARY KEY,
    number     VARCHAR(30) NOT NULL UNIQUE,                      -- номер поставки
    created_at TIMESTAMP   NOT NULL DEFAULT now()
);

-- 3. Партии ---------------------------------------------------
-- Партия = продукт из конкретной поставки со своим сроком годности
CREATE TABLE batches (
    id         BIGSERIAL PRIMARY KEY,
    supply_id  BIGINT         NOT NULL REFERENCES supplies (id) ON DELETE CASCADE,
    product_id BIGINT         NOT NULL REFERENCES products (id),
    quantity   NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),     -- сколько пришло
    remaining  NUMERIC(12, 3) NOT NULL,                          -- сколько осталось
    expires_at DATE           NOT NULL,
    CONSTRAINT chk_remaining CHECK (remaining >= 0 AND remaining <= quantity)
);

CREATE INDEX idx_batches_product_expires ON batches (product_id, expires_at);
CREATE INDEX idx_batches_supply ON batches (supply_id);

-- 4. Готовая продукция пекарни ---------------------------------
CREATE TABLE goods (
    id           BIGSERIAL PRIMARY KEY,
    name         VARCHAR(120)  NOT NULL UNIQUE,
    category     VARCHAR(50)   NOT NULL,
    price        NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    is_available BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMP     NOT NULL DEFAULT now()
);

-- 5. Рецептуры (состав готовой продукции) ----------------------
CREATE TABLE recipes (
    id         BIGSERIAL PRIMARY KEY,
    good_id    BIGINT         NOT NULL REFERENCES goods (id) ON DELETE CASCADE,
    product_id BIGINT         NOT NULL REFERENCES products (id),
    quantity   NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
    CONSTRAINT uq_recipe UNIQUE (good_id, product_id)
);

-- 6. Клиенты --------------------------------------------------
CREATE TABLE customers (
    id            BIGSERIAL PRIMARY KEY,
    full_name     VARCHAR(120) NOT NULL,
    phone         VARCHAR(20)  NOT NULL UNIQUE,
    email         VARCHAR(120) UNIQUE,
    address       VARCHAR(255),
    password_hash VARCHAR(255) NOT NULL,                         -- bcrypt-хеш, не открытый пароль
    created_at    TIMESTAMP    NOT NULL DEFAULT now()
);

-- 7. Заказы ---------------------------------------------------
CREATE TABLE orders (
    id               BIGSERIAL PRIMARY KEY,
    number           VARCHAR(30) NOT NULL UNIQUE,
    customer_id      BIGINT      NOT NULL REFERENCES customers (id),
    status           VARCHAR(20) NOT NULL DEFAULT 'NEW',
    created_at       TIMESTAMP   NOT NULL DEFAULT now(),
    delivery_address VARCHAR(255),
    total            NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    CONSTRAINT chk_order_status CHECK (status IN
        ('NEW', 'CONFIRMED', 'COOKING', 'DELIVERING', 'DONE', 'CANCELLED'))
);

CREATE INDEX idx_orders_customer ON orders (customer_id);
CREATE INDEX idx_orders_status   ON orders (status);
CREATE INDEX idx_orders_created  ON orders (created_at);

-- 8. Позиции заказа -------------------------------------------
CREATE TABLE order_items (
    id         BIGSERIAL PRIMARY KEY,
    order_id   BIGINT         NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    good_id    BIGINT         NOT NULL REFERENCES goods (id),
    quantity   NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
    price      NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    CONSTRAINT uq_order_good UNIQUE (order_id, good_id)
);

-- 9. История статусов заказа ----------------------------------
CREATE TABLE order_status_history (
    id         BIGSERIAL PRIMARY KEY,
    order_id   BIGINT      NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    status     VARCHAR(20) NOT NULL,
    changed_at TIMESTAMP   NOT NULL DEFAULT now(),
    comment    VARCHAR(255),
    CONSTRAINT chk_history_status CHECK (status IN
        ('NEW', 'CONFIRMED', 'COOKING', 'DELIVERING', 'DONE', 'CANCELLED'))
);

CREATE INDEX idx_history_order ON order_status_history (order_id, changed_at);

-- 10. Движения склада -----------------------------------------
-- Нужны, чтобы при отмене заказа вернуть продукт в те же партии
CREATE TABLE stock_movements (
    id         BIGSERIAL PRIMARY KEY,
    order_id   BIGINT         REFERENCES orders (id) ON DELETE CASCADE,
    batch_id   BIGINT         NOT NULL REFERENCES batches (id),
    quantity   NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
    kind       VARCHAR(20)    NOT NULL,
    created_at TIMESTAMP      NOT NULL DEFAULT now(),
    CONSTRAINT chk_movement_kind CHECK (kind IN ('WRITE_OFF', 'RETURN', 'AUTO'))
);

CREATE INDEX idx_movements_order ON stock_movements (order_id);
CREATE INDEX idx_movements_batch ON stock_movements (batch_id);
CREATE INDEX idx_movements_kind_created ON stock_movements (kind, created_at);
