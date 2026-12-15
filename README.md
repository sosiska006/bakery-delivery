# Bakery — учебный проект «Пекарня с доставкой на дом»

Учебный fullstack-проект для дисциплин «Практическая подготовка» (профессиональный модуль разработки программного обеспечения / разработки и администрирования баз данных).

## Описание проекта

Система «Пекарня с доставкой на дом» предназначена для учёта:

- продуктов (`products`) и поставок (`supplies`);
- партий (`batches`), движений склада (`stock_movements`) и расчёта остатков (`stock`);
- рецептов (`recipes`) и готовой продукции (`goods`);
- клиентов (`customers`) и заказов (`orders`) с историей статусов (`order_status_history`);
- автоматического стоп-листа и горячих предложений по истекающим ингредиентам.

## Технологии

**Бэкенд и база данных:**

- Java 17, Maven
- Spring Boot 3.3.5 (Spring Web, Spring Data JPA, Spring Validation, Spring Security + bcrypt)
- Springdoc OpenAPI / Swagger UI
- PostgreSQL 16 (через Docker Compose)
- H2 (для автотестов)

**Фронтенд:**

- React 18 + TypeScript
- Vite 5
- Chakra UI 2
- React Router 6

## Структура проекта

- `src/main/java/ru/bakery/` — бэкенд на Spring Boot (контроллеры, сервисы, репозитории, модели, DTO, конфигурация CORS/Security);
- `src/main/resources/application.properties` — настройки подключения к БД, порога истечения и учётной записи менеджера;
- `src/test/java/ru/bakery/BakeryFlowTest.java` — интеграционные тесты основных сценариев на H2;
- `frontend/` — веб-интерфейс (React + Vite + TypeScript + Chakra UI);
- `database/01_schema.sql` — схема базы данных (10 таблиц, ограничения целостности);
- `database/02_seed.sql` — тестовые данные (справочники, поставки, партии, блюда, рецепты, клиенты, заказы);
- `database/03_roles.sql` — роли `bakery_admin` / `bakery_user`, права доступа, SCRAM-хеширование паролей;
- `database/examples/03_queries.sql` — набор SQL-запросов;
- `database/examples/backup_restore.md` — процедура резервного копирования и восстановления;
- `docker-compose.yml` — запуск контейнера PostgreSQL 16 (`bakery-db`);
- `pom.xml` — зависимости и сборка Maven.

---

## Быстрый запуск

### 1. Установка инструментов

Для запуска понадобятся **JDK 17**, **Maven**, **Docker** (с `docker compose`) и **Node.js 18+ / npm**.

**Windows:**

- Установите [Docker Desktop](https://www.docker.com/products/docker-desktop/) и запустите его до старта БД.
- Установите JDK 17 (например, Adoptium Temurin 17), Apache Maven и Node.js LTS — с официальных сайтов или через `winget`:

```powershell
winget install EclipseAdoptium.Temurin.17.JDK
winget install Apache.Maven
winget install OpenJS.NodeJS.LTS
```

- Если используется несколько версий Java, задайте переменную среды `JAVA_HOME` на папку JDK 17 и откройте новый терминал.

**Linux (Ubuntu / Debian):**

```bash
sudo apt update
sudo apt install -y openjdk-17-jdk maven

# Docker (если ещё не установлен): https://docs.docker.com/engine/install/
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"   # после этого перезайдите в систему

# Node.js 18+ и npm (удобнее через nvm): https://github.com/nvm-sh/nvm
```

Если `JAVA_HOME` не задан:

```bash
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
# чтобы сохранить: добавьте строку в ~/.bashrc или ~/.zshrc
```

**macOS (Homebrew):**

```bash
brew install openjdk@17 maven node
brew install --cask docker
```

**Проверка окружения (на любой ОС):**

```bash
java -version
mvn -version
docker compose version
node -v
npm -v
```

### 2. База данных

Из корня репозитория `bakery-delivery` (предварительно убедитесь, что Docker / Docker Desktop запущен):

```bash
docker compose up -d
docker ps
```

> Дождитесь, пока контейнер `bakery-db` перейдёт в статус `healthy` (обычно 5–15 секунд при первом запуске, пока выполняются `01_schema.sql`, `02_seed.sql` и `03_roles.sql`). Если запустить бэкенд раньше, он завершится с ошибкой подключения к БД.

### 3. Бэкенд

Из корня репозитория:

```bash
mvn spring-boot:run
```

Проверка: <http://localhost:8080/api/products> и <http://localhost:8080/swagger-ui.html>.

### 4. Фронтенд

Во втором терминале из папки `frontend`:

```bash
cd frontend
npm install
npm run dev
```

Откройте <http://localhost:5173>.

---

## Переменные окружения

Фронтенд берёт адрес API из `frontend/.env`:

```env
VITE_API_URL=http://localhost:8080
```

Менять адрес в коде не нужно.

Настройки бэкенда лежат в `src/main/resources/application.properties`:
подключение к PostgreSQL, порог истечения партии (`bakery.expiring-days`), вывод ошибок валидации и учебная учётка менеджера (`bakery.admin.*`).

CORS на бэкенде разрешён для:

- `http://localhost:5173` — Vite;
- `http://localhost:3000` — альтернативный порт фронтенда.

Если запускаете фронтенд на другом порту, добавьте его в `src/main/java/ru/bakery/config/CorsConfig.java`.

---

## API

Базовый адрес: `http://localhost:8080`  
Формат — JSON, кодировка UTF-8. Swagger: <http://localhost:8080/swagger-ui.html>.

Эндпоинты пока открыты (фронт хранит токен и роль в `localStorage` без заголовка `Authorization`). Роли проверяются на `/api/auth/login` и `/api/auth/register`.

| Метод | URL | Что делает |
|---|---|---|
| GET | `/api/products` | справочник продуктов |
| POST | `/api/supplies` | принять поставку, создать партии |
| GET | `/api/stock` | остатки по продуктам: годные / истекающие / просроченные |
| GET | `/api/stock/batches` | остатки по партиям, оставшийся срок и статус |
| GET | `/api/goods` | готовая продукция и рецепты |
| GET | `/api/goods/{id}` | одна позиция с рецептом |
| GET | `/api/customers` | клиенты (без хеша пароля) |
| GET | `/api/customers/{id}` | один клиент |
| POST | `/api/orders` | оформить заказ, проверить ингредиенты |
| GET | `/api/orders?q=&status=` | поиск по номеру, имени, телефону и статусу |
| GET | `/api/orders/{id}` | заказ с позициями и историей статусов |
| POST | `/api/orders/{id}/status` | сменить статус (недопустимый переход — 409) |
| GET | `/api/stoplist` | сколько порций можно приготовить и что в стопе |
| GET | `/api/offers` | горячие предложения по истекающим ингредиентам |
| POST | `/api/auth/login` | вход менеджера или клиента |
| POST | `/api/auth/register` | регистрация клиента, пароль сразу хешируется |

### Приём поставки

```http
POST /api/supplies
Content-Type: application/json
```

```json
{
  "number": "SUP-001",
  "items": [
    { "productId": 1, "quantity": 25 },
    { "productId": 4, "quantity": 40, "shelfLifeDays": 2 }
  ]
}
```

Правила:

- `number` — обязателен, не пустой, до 30 символов, уникальный;
- `items` — минимум одна позиция;
- `productId` — id из справочника;
- `quantity` — больше `0`, до 3 знаков после запятой;
- `shelfLifeDays` — необязателен. Если не указан, берётся срок из справочника.
  Срок годности партии = дата поставки + срок хранения.

Ответ `201 Created` содержит созданные партии с датами годности.

Ошибки:

| Код | Причина |
|---|---|
| 400 | ошибка валидации (пустой номер, количество ≤ 0, пустой список) |
| 404 | продукт с таким `productId` не найден |
| 409 | поставка с таким номером уже существует |

### Статусы партий

| Статус | Значение | В интерфейсе |
|---|---|---|
| `OK` | до конца срока больше 2 дней | зелёный, «Свежее» |
| `EXPIRING` | осталось 0–2 дня | жёлтый, «Истекает» |
| `EXPIRED` | срок вышел, `daysLeft` отрицательный | красный, «Просрочено» |

Порог истечения настраивается в `src/main/resources/application.properties`:

```properties
bakery.expiring-days=2
```

Партии с нулевым остатком в `/api/stock/batches` не попадают.
Сортировка уже приходит с бэкенда: раньше истекает — выше.

### Заказ

```http
POST /api/orders
Content-Type: application/json
```

```json
{
  "number": "ORD-100",
  "customerId": 1,
  "deliveryAddress": "г. Ростов-на-Дону, ул. Садовая, 12",
  "items": [
    { "goodId": 1, "quantity": 2 },
    { "goodId": 2, "quantity": 1 }
  ]
}
```

Правила:

- ингредиенты проверяются по всему заказу сразу, а не по каждой позиции отдельно;
- просроченные партии в расчёт не входят;
- при нехватке ответ `409` и текст, чего именно не хватает;
- склад ещё не двигается: списание происходит при переходе в `COOKING`;
- списание идёт по FEFO — сначала партия с самым ранним сроком годности;
- сумма заказа считается на сервере по текущим ценам.

Смена статуса:

```json
{ "status": "CONFIRMED", "comment": "Подтверждён менеджером" }
```

Допустимые переходы:

```text
NEW → CONFIRMED → COOKING → DELIVERING → DONE
NEW, CONFIRMED, COOKING → CANCELLED
```

Из `DELIVERING` можно только в `DONE`. Из `DONE` и `CANCELLED` выйти нельзя.
Если заказ отменяют после `COOKING`, продукты возвращаются в те же партии.

### Стоп-лист и горячие предложения

`GET /api/stoplist` для каждого блюда считает, сколько порций можно собрать
из годных остатков. `stopped: true`, если порций меньше одной.

`GET /api/offers` отдаёт блюда, которые ещё можно приготовить и в рецепте
которых есть ингредиент со сроком не дальше `bakery.expiring-days`.
Чем меньше дней осталось, тем выше `priority`. В `reason` написано, почему блюдо в списке.

### Вход и регистрация

```json
{ "phone": "+7-900-000-00-00", "password": "admin123" }
```

| Роль | Кто | Учётка |
|---|---|---|
| `ADMIN` | менеджер пекарни | телефон `+7-900-000-00-00`, пароль `admin123` |
| `USER` | клиент из таблицы `customers` | телефоны `+7-900-101-01-01` … `+7-900-101-01-06`, пароль `client123` |

Нового клиента с ролью `USER` можно также создать через `POST /api/auth/register` (или на вкладке «Регистрация» в интерфейсе). Пароли клиентов в базе хранятся как bcrypt. Неверный пароль — `401`.

### Проверка через консоль

Linux / macOS:

```bash
curl http://localhost:8080/api/products

curl -X POST http://localhost:8080/api/supplies \
  -H "Content-Type: application/json" \
  -d '{"number":"SUP-001","items":[{"productId":1,"quantity":25},{"productId":4,"quantity":40,"shelfLifeDays":2}]}'
```

Windows PowerShell — надёжнее через `Invoke-RestMethod`:

```powershell
# GET
Invoke-RestMethod http://localhost:8080/api/products

# POST
$body = @{
    number = "SUP-001"
    items  = @(
        @{ productId = 1; quantity = 25 },
        @{ productId = 4; quantity = 40; shelfLifeDays = 2 }
    )
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method Post `
  -Uri "http://localhost:8080/api/supplies" `
  -ContentType "application/json" `
  -Body $body
```

Для GET можно использовать и `curl.exe`, но не алиас `curl` из PowerShell.

---

## Страницы фронтенда

- **Вход и регистрация** — авторизация по телефону и паролю (`ADMIN` / `USER`), регистрация новых клиентов, отображение имени и роли в шапке, выход с очисткой `localStorage` и синхронизацией между вкладками. Без авторизации приложение перенаправляет на страницу входа.
- **Новая поставка** *(только `ADMIN`)* — номер поставки и динамический список позиций:
  добавление/удаление, выбор продукта, количество, необязательный срок хранения.
  Единица измерения подставляется по продукту. Есть валидация до отправки и
  понятные сообщения от бэкенда (400, 404, 409, нет связи). После успеха
  показывается карточка с созданными партиями и датами годности.
- **Остатки** *(только `ADMIN`)* — три сводные плашки (продуктов на складе, партий истекает,
  партий просрочено) и таблица остатков по продуктам.
- **Партии** *(только `ADMIN`)* — таблица партий: остаток, дата окончания срока, сколько осталось,
  цветной бейдж статуса. Истекающие и просроченные строки подкрашены.
- **Заказы** — список заказов с поиском и фильтром по статусу
  (роль `USER` видит только свои заказы), форма оформления нового заказа с выбором
  клиента, адреса и позиций, карточка заказа с составом, карточкой клиента, рецептами
  блюд и вертикальной лентой истории статусов. Для `ADMIN` доступны переходы статусов
  по правилам, для `USER` — только отмена заказа до передачи в доставку (включая статус
  «Готовится»), с подтверждением возврата продуктов на склад и обновлением остатков
  и стоп-листа.
- **Стоп-лист** *(только `ADMIN`)* — сводные плашки, фильтр и таблица доступных порций и дефицитных ингредиентов с красной
  подсветкой позиций в стоп-листе и пустым состоянием.
- **Горячие предложения** — карточки блюд с истекающими в ближайшие дни
  ингредиентами, причиной, приоритетом, просмотром рецепта и быстрым переходом к заказу.

Во всех разделах есть индикаторы загрузки, пустые состояния, обработка ошибок сети и адаптация под мобильные экраны.

---

## Сборка

Бэкенд:

```bash
mvn clean package
java -jar target/bakery-0.0.1.jar
```

Фронтенд:

```bash
cd frontend
npm run build
npm run preview
```

Готовая сборка фронтенда лежит в `frontend/dist`.

`npm run preview` по умолчанию поднимает сервер на `http://localhost:4173`.
CORS на бэкенде разрешает только `3000` и `5173`, поэтому для preview либо
добавьте `4173` в `src/main/java/ru/bakery/config/CorsConfig.java`, либо проверяйте приложение через `npm run dev`.

---

## Пересоздание базы данных

У контейнера нет именованного volume, поэтому:

- сохранить данные между перезапусками: `docker compose stop` и `docker compose start`;
- пересоздать базу с нуля (работает одинаково в PowerShell, cmd, bash и zsh):

```bash
docker compose down
docker compose up -d
```

При пересоздании схема (`01_schema.sql`), тестовые данные (`02_seed.sql`) и роли (`03_roles.sql`) выполнятся заново. Это также нужно сделать, если контейнер создавался на старой версии схемы без таблицы `stock_movements` и Hibernate останавливается на `ddl-auto=validate`.

---

## Частые проблемы

| Проблема | Решение |
|---|---|
| `mvn` не распознан | Maven не в `PATH` или терминал открыт до настройки. Откройте новый терминал, проверьте `mvn -version`. |
| `mvn -version` показывает Java 25 вместо 17 | Задайте `JAVA_HOME` на JDK 17 и откройте новый терминал. |
| Docker не запускается (`pipe/dockerDesktopLinuxEngine`) | Запустите Docker Desktop (Windows/macOS) или `sudo systemctl start docker` (Linux). |
| `mvn spring-boot:run` падает сразу после `docker compose up -d` | PostgreSQL ещё инициализируется. Дождитесь статуса `healthy` в `docker ps` и запустите `mvn spring-boot:run` снова. |
| Порт 5432 занят | Остановите локальный PostgreSQL или измените порт в `docker-compose.yml` и `application.properties`. |
| Порт 8080 занят | Остановите другой процесс или задайте `server.port` в `application.properties`. |
| Порт 5173 занят | Vite запущен со `strictPort`; закройте старый процесс или поменяйте порт и CORS на бэкенде. |
| Ошибка CORS | Фронтенд должен работать на `localhost:5173` или `localhost:3000`, либо добавьте порт в `src/main/java/ru/bakery/config/CorsConfig.java`. |
| Бэкенд падает на `ddl-auto=validate` | База не инициализирована или схема устарела: выполните `docker compose down`, затем `docker compose up -d`. |
| Нет горячих предложений | Это нормально, если у ингредиентов в рецептах доступных блюд срок годности больше 2 дней. Для проверки создайте поставку масла с `shelfLifeDays = 1`. |
| В PowerShell `curl` ведёт себя странно | Используйте `curl.exe` или `Invoke-RestMethod`. |

---

## Данные и доступы

Все данные вымышленные. Пароли ниже только для учебного стенда.

Параметры БД для разработки:

```text
host:     localhost
port:     5432
database: bakery
user:     bakery
password: bakery
```

---

## Проверки

```bash
mvn test
```

`BakeryFlowTest` поднимает H2 и проверяет ключевые сценарии:

1. поставка создаёт партию со сроком «сегодня + срок хранения»;
2. повторный номер поставки — `409`;
3. пустой номер и пустой список — `400`;
4. несуществующий продукт — `404`;
5. заказ списывает раннюю партию, а не позднюю;
6. заказ при нехватке ингредиентов отклоняется — `409`;
7. прыжок `NEW → DONE` запрещён — `409`;
8. отмена после `COOKING` возвращает остаток в ту же партию;
9. стоп-лист помечает блюдо, на которое не хватает ингредиента;
10. вход менеджера, вход клиента и отказ при неверном пароле (`401`).

## Дальнейшие этапы

- закрыть эндпоинты по ролям на бэкенде, когда фронт начнёт передавать токен;
- уведомления об истекающих партиях;
- аналитика списаний.
