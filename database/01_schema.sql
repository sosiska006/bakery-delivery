-- Схема БД: пекарня с доставкой (блок "Поставки и партии")

CREATE TABLE products (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE,
    unit            VARCHAR(10)  NOT NULL,                       -- кг, л, шт
    shelf_life_days INTEGER      NOT NULL CHECK (shelf_life_days > 0)
);

CREATE TABLE supplies (
    id         BIGSERIAL PRIMARY KEY,
    number     VARCHAR(30) NOT NULL UNIQUE,                      -- номер поставки
    created_at TIMESTAMP   NOT NULL DEFAULT now()
);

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
