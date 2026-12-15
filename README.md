# Bakery — учебный проект «Пекарня с доставкой на дом»

Учебный backend-проект для дисциплин «Практическая подготовка» (профессиональный модуль разработки программного обеспечения / разработки и администрирования баз данных).

## Описание проекта

Система «Пекарня с доставкой на дом» предназначена для учёта:

- продуктов (`products`) и поставок (`supplies`);
- партий (`batches`) и расчёта остатков (`stock`);
- рецептов (`recipes`) и готовой продукции (`goods`);
- клиентов (`customers`) и заказов (`orders`) с историей статусов (`order_status_history`).

## Технологии

- Java 17
- Spring Boot 3.3.5
- Spring Data JPA, Spring Web, Spring Validation, Spring Security (RBAC)
- PostgreSQL 16
- Docker Compose (PostgreSQL + backend)

## Структура

- `database/01_schema.sql` — схема базы данных (9 таблиц, ограничения целостности);
- `database/02_seed.sql` — тестовые данные (справочники и тестовые записи);
- `database/03_roles.sql` — роли `bakery_admin` / `bakery_user`, права доступа, SCRAM-хеширование паролей;
- `database/examples/03_queries.sql` — набор SQL-запросов;
- `database/examples/backup_restore.md` — процедура резервного копирования и восстановления.

## Быстрый запуск

```bash
docker compose up -d
```

Затем:

```bash
docker compose exec bakery psql -U postgres -d bakery -f database/01_schema.sql
docker compose exec bakery psql -U postgres -d bakery -f database/02_seed.sql
docker compose exec bakery psql -U postgres -d bakery -f database/03_roles.sql
```

## Тестовые данные

- не менее 20 тестовых записей для проверки целостности и запросов;
- не менее 8 SQL-запросов разных видов (select / filter / sort / join / group / insert / update / delete);
- проверки входных данных на уровне приложения и базы данных;
- резервное копирование и восстановление.

## Отчёты

- `build/report_up01.docx` / `report_up01.pdf` — отчёт по учебной практике УП01;
- `build/report_up11.docx` / `report_up11.pdf` — отчёт по производственной практике УП11;
- `build/diary.docx` / `diary.pdf` — дневник по обеим практикам;
- `build/title.docx` / `title.pdf` — титульный лист и аттестационный лист.
