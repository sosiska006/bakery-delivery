-- ============================================================
-- Демонстрационные SQL-запросы (УП11)
-- Файл не выполняется автоматически при инициализации контейнера.
-- Запуск: psql -U bakery -d bakery -f database/examples/03_queries.sql
-- ============================================================

-- 1. Выборка с фильтрацией и сортировкой
--    Продукты со сроком хранения больше 30 дней, от большего к меньшему
SELECT id, name, unit, shelf_life_days
FROM products
WHERE shelf_life_days > 30
ORDER BY shelf_life_days DESC, name;

-- 2. Объединение таблиц (JOIN)
--    Остатки по партиям с названием продукта и номером поставки
SELECT b.id,
       s.number          AS supply_number,
       p.name            AS product_name,
       b.remaining,
       p.unit,
       b.expires_at,
       (b.expires_at - CURRENT_DATE) AS days_left
FROM batches b
JOIN supplies s ON s.id = b.supply_id
JOIN products p ON p.id = b.product_id
WHERE b.remaining > 0
ORDER BY b.expires_at, b.id;

-- 3. Группировка
--    Суммарный остаток и количество партий по каждому продукту
SELECT p.name,
       p.unit,
       COUNT(b.id)          AS batch_count,
       SUM(b.remaining)     AS total_remaining,
       MIN(b.expires_at)    AS nearest_expiry
FROM products p
LEFT JOIN batches b ON b.product_id = p.id AND b.remaining > 0
GROUP BY p.id, p.name, p.unit
ORDER BY total_remaining DESC NULLS LAST;

-- 4. Объединение + группировка
--    Заказы с клиентом, количеством позиций и суммой позиций
SELECT o.number,
       c.full_name,
       o.status,
       o.created_at,
       COUNT(oi.id)        AS item_count,
       COALESCE(SUM(oi.quantity * oi.price), 0) AS items_total,
       o.total
FROM orders o
JOIN customers c ON c.id = o.customer_id
LEFT JOIN order_items oi ON oi.order_id = o.id
GROUP BY o.id, o.number, c.full_name, o.status, o.created_at, o.total
ORDER BY o.created_at DESC;

-- 5. Подзапрос
--    Готовая продукция, которая ещё ни разу не заказывалась
SELECT g.id, g.name, g.price
FROM goods g
WHERE NOT EXISTS (
    SELECT 1 FROM order_items oi WHERE oi.good_id = g.id
)
ORDER BY g.name;

-- 6. Добавление данных (клиент + заказ + позиция + история)
BEGIN;

INSERT INTO customers (full_name, phone, email, address, password_hash)
VALUES ('Тестов Тест Тестович', '+7-900-999-99-99', 'test@example.ru',
        'г. Ростов-на-Дону, ул. Тестовая, 1',
        crypt('test123', gen_salt('bf')));

INSERT INTO orders (number, customer_id, status, delivery_address, total)
SELECT 'ORD-TEST-001', c.id, 'NEW', c.address, 208.00
FROM customers c WHERE c.phone = '+7-900-999-99-99';

INSERT INTO order_items (order_id, good_id, quantity, price)
SELECT o.id, g.id, 1, g.price
FROM orders o, goods g
WHERE o.number = 'ORD-TEST-001' AND g.name = 'Круассан с маслом';

INSERT INTO order_status_history (order_id, status, comment)
SELECT o.id, 'NEW', 'Тестовый заказ создан'
FROM orders o WHERE o.number = 'ORD-TEST-001';

COMMIT;

-- 7. Изменение данных (смена статуса + запись в историю)
BEGIN;

UPDATE orders
SET status = 'CONFIRMED'
WHERE number = 'ORD-TEST-001';

INSERT INTO order_status_history (order_id, status, comment)
SELECT o.id, 'CONFIRMED', 'Подтверждён менеджером'
FROM orders o WHERE o.number = 'ORD-TEST-001';

COMMIT;

-- 8. Удаление данных (каскадное удаление позиций и истории)
DELETE FROM orders WHERE number = 'ORD-TEST-001';

-- 9. Истекающие партии (в пределах 3 дней)
SELECT p.name,
       b.remaining,
       b.expires_at,
       (b.expires_at - CURRENT_DATE) AS days_left
FROM batches b
JOIN products p ON p.id = b.product_id
WHERE b.remaining > 0
  AND b.expires_at BETWEEN CURRENT_DATE AND CURRENT_DATE + 3
ORDER BY b.expires_at;

-- 10. Стоп-лист: сколько порций каждого блюда можно приготовить
--     из текущих остатков (минимум по ингредиентам рецепта)
WITH possible AS (
    SELECT g.id,
           g.name,
           MIN(FLOOR(COALESCE(SUM(b.remaining), 0) / r.quantity)) AS portions
    FROM goods g
    JOIN recipes r ON r.good_id = g.id
    LEFT JOIN batches b ON b.product_id = r.product_id
                       AND b.remaining > 0
                       AND b.expires_at >= CURRENT_DATE
    GROUP BY g.id, g.name, r.product_id, r.quantity
)
SELECT id, name, COALESCE(MIN(portions), 0) AS portions
FROM possible
GROUP BY id, name
ORDER BY portions, name;
