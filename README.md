# Bakery — информационная система пекарни с доставкой

Учебный проект по УП01 (учебная практика) и УП11 (производственная практика).
Тема: **«Пекарня с доставкой на дом»**.
Стек: Java 17, Spring Boot 3.3, Spring Data JPA, PostgreSQL 16, Docker.

## Возможности

- справочник ингредиентов (`products`) и готовой продукции (`goods`);
- приём поставок (`supplies`) с автоматическим созданием партий (`batches`);
- расчёт остатков, сроков годности и статусов партий (`OK` / `EXPIRING` / `EXPIRED`);
- рецептуры (`recipes`) и расчёт возможного количества порций по остаткам;
- клиенты (`customers`), заказы (`orders`), позиции заказов (`order_items`);
- история статусов заказа (`order_status_history`);
- роли БД `bakery_admin` и `bakery_user` с разграничением прав;
- резервное копирование и проверка восстановления (`pg_dump` / `pg_restore`).

## Запуск

Нужны: JDK 17+, Maven, Docker.

```bash
# 1. база данных: схема, тестовые данные и роли создаются при первом старте
docker compose up -d

# 2. бэкенд
mvn spring-boot:run
```

API: <http://localhost:8080>  
Swagger UI: <http://localhost:8080/swagger-ui.html>

Пересоздать БД с нуля:

```bash
docker compose down -v && docker compose up -d
```

## Структура

```
database/
  01_schema.sql          таблицы, индексы, ограничения (9 сущностей)
  02_seed.sql            тестовые данные (60+ записей)
  03_roles.sql           роли bakery_admin / bakery_user и гранты
  examples/
    03_queries.sql       10 демонстрационных SQL-запросов
    backup_restore.md    резервное копирование и восстановление
src/main/java/ru/bakery/
  controller/            REST API (интерфейсный слой)
  service/               бизнес-логика: поставки, остатки, статусы
  repository/            доступ к данным (Spring Data JPA)
  model/                 сущности: Product, Supply, Batch
  dto/                   тела запросов и ответов
  config/                CORS для фронтенда
```

## Модель данных

| Таблица | Назначение | Связи |
|---|---|---|
| `products` | ингредиенты | 1:N с `batches`, `recipes` |
| `supplies` | поставки | 1:N с `batches` |
| `batches` | партии ингредиентов | N:1 к `supplies`, `products` |
| `goods` | готовая продукция | 1:N с `recipes`, `order_items` |
| `recipes` | состав продукции | N:1 к `goods`, `products` |
| `customers` | клиенты | 1:N с `orders` |
| `orders` | заказы | N:1 к `customers`; 1:N к `order_items`, `order_status_history` |
| `order_items` | позиции заказа | N:1 к `orders`, `goods` |
| `order_status_history` | история статусов | N:1 к `orders` |

Схема содержит внешние ключи, `CHECK`-ограничения на количества, цены,
статусы и сроки, а также индексы по часто используемым полям.

## Эндпоинты

| Метод | URL | Что делает |
|---|---|---|
| GET | `/api/products` | справочник ингредиентов |
| POST | `/api/supplies` | принять поставку, создать партии |
| GET | `/api/stock` | остатки по продуктам (годные / истекающие / просроченные) |
| GET | `/api/stock/batches` | остатки по партиям, оставшийся срок, статус |

Пример поставки:

```bash
curl -X POST http://localhost:8080/api/supplies \
  -H "Content-Type: application/json" \
  -d '{"number":"SUP-001","items":[
        {"productId":1,"quantity":25},
        {"productId":4,"quantity":40,"shelfLifeDays":5}
      ]}'
```

`shelfLifeDays` необязателен: если не указан, берётся срок хранения из
справочника. Срок годности партии = дата поставки + срок хранения.

Статус партии: `OK`, `EXPIRING` (осталось не больше `bakery.expiring-days`
дней, по умолчанию 2), `EXPIRED` (срок вышел).

Ошибки: 400 — неверные данные (пустой номер, количество ≤ 0, пустой список),
404 — продукт не найден, 409 — номер поставки уже существует.

## Учётные записи БД

| Роль | Назначение | Права |
|---|---|---|
| `bakery_admin` | администратор | SELECT/INSERT/UPDATE/DELETE по всем таблицам |
| `bakery_user` | менеджер заказов | чтение справочников, работа с заказами и клиентами, без удаления |

Пароли ролей хранятся в PostgreSQL в виде SCRAM-SHA-256. Пароли клиентов
хранятся только как bcrypt-хеш (`crypt(..., gen_salt('bf'))`), открытый текст
в БД не записывается.

> Демонстрационные пароли ролей приведены в `database/03_roles.sql` и
> предназначены только для учебного стенда.

## Резервное копирование

Полная инструкция — `database/examples/backup_restore.md`. Кратко:

```bash
docker exec -t bakery-db pg_dump -U bakery -d bakery -Fc -f /tmp/bakery.dump
docker cp bakery-db:/tmp/bakery.dump ./backup/
docker exec -t bakery-db pg_restore -U bakery -d bakery_restore --no-owner /tmp/bakery.dump
```

## Проверка SQL-запросов

```bash
docker exec -i bakery-db psql -U bakery -d bakery < database/examples/03_queries.sql
```
