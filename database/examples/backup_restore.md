# Резервное копирование и восстановление БД «Пекарня»

Документ описывает создание резервной копии, проверку восстановления и
контроль целостности для PostgreSQL 16, запущенного в Docker
(`docker-compose.yml`, контейнер `bakery-db`).

## 1. Подготовка каталога

```bash
mkdir -p backup
```

## 2. Логическая резервная копия (pg_dump)

Полная копия в пользовательском формате (сжатие + возможность выборочного
восстановления):

```bash
docker exec -t bakery-db pg_dump \
  -U bakery -d bakery -Fc -Z 9 \
  -f /tmp/bakery_$(date +%Y%m%d_%H%M).dump

docker cp bakery-db:/tmp/bakery_$(date +%Y%m%d_%H%M).dump ./backup/
```

Копия только схемы (для документирования структуры):

```bash
docker exec -t bakery-db pg_dump -U bakery -d bakery --schema-only \
  -f /tmp/bakery_schema.sql
docker cp bakery-db:/tmp/bakery_schema.sql ./backup/
```

Копия только данных:

```bash
docker exec -t bakery-db pg_dump -U bakery -d bakery --data-only \
  -f /tmp/bakery_data.sql
docker cp bakery-db:/tmp/bakery_data.sql ./backup/
```

Резервная копия всех баз кластера (глобальные объекты и роли):

```bash
docker exec -t bakery-db pg_dumpall -U bakery -f /tmp/bakery_all.sql
docker cp bakery-db:/tmp/bakery_all.sql ./backup/
```

## 3. Проверка копии без восстановления

```bash
docker exec -t bakery-db pg_restore -l /tmp/bakery_20261209_1200.dump
```

Команда выводит оглавление архива: таблицы, индексы, ограничения,
последовательности. Если файл повреждён, `pg_restore` завершится ошибкой.

## 4. Восстановление в отдельную базу (проверка)

Восстанавливаем копию в базу `bakery_restore`, чтобы не затронуть рабочую:

```bash
docker exec -t bakery-db psql -U bakery -d postgres \
  -c "DROP DATABASE IF EXISTS bakery_restore;"
docker exec -t bakery-db psql -U bakery -d postgres \
  -c "CREATE DATABASE bakery_restore;"

docker exec -t bakery-db pg_restore \
  -U bakery -d bakery_restore --no-owner --no-privileges \
  /tmp/bakery_20261209_1200.dump
```

Флаг `--no-owner` позволяет восстановить объекты под текущим пользователем,
`--no-privileges` не переносит гранты (их при необходимости выдают повторно
скриптом `03_roles.sql`).

## 5. Проверка целостности после восстановления

Сравниваем количество строк по всем таблицам рабочей и восстановленной баз:

```bash
docker exec -t bakery-db psql -U bakery -d bakery -Atc "
SELECT 'products', count(*) FROM products
UNION ALL SELECT 'supplies', count(*) FROM supplies
UNION ALL SELECT 'batches', count(*) FROM batches
UNION ALL SELECT 'goods', count(*) FROM goods
UNION ALL SELECT 'recipes', count(*) FROM recipes
UNION ALL SELECT 'customers', count(*) FROM customers
UNION ALL SELECT 'orders', count(*) FROM orders
UNION ALL SELECT 'order_items', count(*) FROM order_items
UNION ALL SELECT 'order_status_history', count(*) FROM order_status_history
ORDER BY 1;"

docker exec -t bakery-db psql -U bakery -d bakery_restore -Atc "
SELECT 'products', count(*) FROM products
UNION ALL SELECT 'supplies', count(*) FROM supplies
UNION ALL SELECT 'batches', count(*) FROM batches
UNION ALL SELECT 'goods', count(*) FROM goods
UNION ALL SELECT 'recipes', count(*) FROM recipes
UNION ALL SELECT 'customers', count(*) FROM customers
UNION ALL SELECT 'orders', count(*) FROM orders
UNION ALL SELECT 'order_items', count(*) FROM order_items
UNION ALL SELECT 'order_status_history', count(*) FROM order_status_history
ORDER BY 1;"
```

Дополнительные проверки:

```sql
-- Ссылочная целостность: не должно быть «сирот»
SELECT count(*) AS orphan_batches
FROM batches b LEFT JOIN supplies s ON s.id = b.supply_id
WHERE s.id IS NULL;

SELECT count(*) AS orphan_items
FROM order_items oi LEFT JOIN orders o ON o.id = oi.order_id
WHERE o.id IS NULL;

-- Суммы заказов совпадают с суммой позиций
SELECT o.number, o.total, COALESCE(SUM(oi.quantity * oi.price), 0) AS calc_total
FROM orders o
LEFT JOIN order_items oi ON oi.order_id = o.id
GROUP BY o.id, o.number, o.total
HAVING o.total <> COALESCE(SUM(oi.quantity * oi.price), 0);

-- Хеши паролей не пустые и не равны открытому паролю
SELECT count(*) AS bad_password_rows
FROM customers
WHERE password_hash IS NULL
   OR password_hash = ''
   OR password_hash = 'client123';
```

Все запросы должны вернуть `0` (кроме контрольных списков строк).

## 6. Полное восстановление рабочей базы

```bash
# 1. Остановить приложение, чтобы исключить запись во время восстановления
docker compose stop

# 2. Пересоздать базу
docker exec -t bakery-db psql -U bakery -d postgres \
  -c "DROP DATABASE bakery;"
docker exec -t bakery-db psql -U bakery -d postgres \
  -c "CREATE DATABASE bakery OWNER bakery;"

# 3. Восстановить копию
docker exec -t bakery-db pg_restore -U bakery -d bakery \
  --no-owner --no-privileges /tmp/bakery_20261209_1200.dump

# 4. Вернуть роли и права
docker exec -i bakery-db psql -U bakery -d bakery < database/03_roles.sql

# 5. Запустить приложение
docker compose start
```

## 7. Регламент

| Параметр | Значение |
|---|---|
| Тип копии | полная логическая (`pg_dump -Fc`) |
| Периодичность | ежедневно в 02:00, перед обновлением схемы — внепланово |
| Глубина хранения | 30 календарных дней |
| Место хранения | отдельный том/сервер, не на диске с БД |
| Проверка восстановления | не реже одного раза в месяц в базу `bakery_restore` |
| Ответственный | администратор БД |

## 8. Восстановление одной таблицы

```bash
# Список объектов в архиве
docker exec -t bakery-db pg_restore -l /tmp/bakery_20261209_1200.dump

# Восстановить только таблицу orders (в пустую базу или после очистки)
docker exec -t bakery-db pg_restore -U bakery -d bakery_restore \
  --no-owner --no-privileges -t orders /tmp/bakery_20261209_1200.dump
```

## 9. Типовые ошибки

| Ошибка | Причина | Решение |
|---|---|---|
| `database "bakery" is being accessed by other users` | открытые соединения | остановить приложение, `pg_terminate_backend` |
| `role "bakery_admin" already exists` | повторный запуск | блок `IF NOT EXISTS` в `03_roles.sql` |
| `permission denied for table batches` | вход под `bakery_user` | использовать `bakery_admin` или выдать право |
| `archive contains no toc` | повреждённый/текстовый файл | проверить формат `-Fc`, повторить `pg_dump` |
