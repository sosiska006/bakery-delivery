-- ============================================================
-- Роли и права доступа к БД «Пекарня с доставкой на дом»
-- УП11, PostgreSQL 16
--
-- Файл выполняется после 01_schema.sql и 02_seed.sql.
-- Пароли ролей НЕ хранятся в открытом виде в БД: PostgreSQL
-- сохраняет их в pg_authid в виде SCRAM-SHA-256.
-- Для учебного стенда используются демонстрационные пароли.
-- В промышленной эксплуатации пароли задаются через секреты
-- (переменные окружения, vault) и меняются по регламенту.
-- ============================================================

-- 1. Роли ------------------------------------------------
-- Администратор: полный доступ к данным и последовательностям.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bakery_admin') THEN
        CREATE ROLE bakery_admin LOGIN PASSWORD 'Bakery_Admin#2026';
    END IF;
END
$$;

-- Пользователь (менеджер/клиент): работа с заказами и справочниками,
-- без доступа к поставкам, партиям и удалению данных.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bakery_user') THEN
        CREATE ROLE bakery_user LOGIN PASSWORD 'Bakery_User#2026';
    END IF;
END
$$;

-- 2. Базовая схема ---------------------------------------
GRANT USAGE ON SCHEMA public TO bakery_admin, bakery_user;

-- 3. Права администратора --------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO bakery_admin;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO bakery_admin;

-- 4. Права пользователя ----------------------------------
-- Справочники и готовая продукция — только чтение.
GRANT SELECT ON products, goods, recipes TO bakery_user;

-- Заказы: создание и просмотр, изменение статуса и состава.
GRANT SELECT, INSERT, UPDATE ON orders, order_items, order_status_history TO bakery_user;
GRANT USAGE, SELECT ON SEQUENCE orders_id_seq TO bakery_user;
GRANT USAGE, SELECT ON SEQUENCE order_items_id_seq TO bakery_user;
GRANT USAGE, SELECT ON SEQUENCE order_status_history_id_seq TO bakery_user;
GRANT USAGE, SELECT ON SEQUENCE stock_movements_id_seq TO bakery_user;

-- Клиенты: просмотр и регистрация, редактирование своей записи.
GRANT SELECT, INSERT, UPDATE ON customers TO bakery_user;
GRANT USAGE, SELECT ON SEQUENCE customers_id_seq TO bakery_user;

-- Явно отзываем лишние права у роли пользователя.
REVOKE DELETE ON ALL TABLES IN SCHEMA public FROM bakery_user;
REVOKE ALL ON supplies, batches FROM bakery_user;

-- 5. Запрет создания объектов в public для обычных ролей --
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM bakery_user;

-- 6. Проверка выданных прав -------------------------------
-- Список ролей
SELECT rolname, rolcanlogin, rolsuper
FROM pg_roles
WHERE rolname IN ('bakery_admin', 'bakery_user')
ORDER BY rolname;

-- Права на таблицы
SELECT grantee, table_name, string_agg(privilege_type, ', ' ORDER BY privilege_type) AS privileges
FROM information_schema.role_table_grants
WHERE grantee IN ('bakery_admin', 'bakery_user')
GROUP BY grantee, table_name
ORDER BY grantee, table_name;
