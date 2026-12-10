# Bakery — мониторинг остатков и сроков годности пекарни

Учебный проект (УП01 + УП11) по кейсу компании «Флагман»: пекарня с доставкой на дом.
Система ведёт учёт поставок и партий, считает сроки годности, показывает остатки
по продуктам и партиям и заранее подсвечивает то, что скоро испортится.

Сейчас реализован первый этап — **«Поставки, партии и остатки»**.
Заказы, стоп-лист, горячие предложения и уведомления запланированы на следующие этапы.

## Стек

| Часть | Технологии |
|---|---|
| Бэкенд | Java 17, Spring Boot 3.3, Spring Data JPA, Bean Validation |
| База данных | PostgreSQL 16 (Docker) |
| Фронтенд | React 18, TypeScript, Vite 5, Chakra UI 2, React Router 6 |
| Документация API | Springdoc OpenAPI / Swagger UI |

## Структура проекта

```text
bakery-delivery/
├─ database/                     SQL-скрипты: схема и справочник продуктов
│  ├─ 01_schema.sql
│  └─ 02_seed.sql
├─ src/main/java/ru/bakery/
│  ├─ controller/                REST-контроллеры
│  ├─ service/                   бизнес-логика: поставки, сроки, статусы
│  ├─ repository/                Spring Data JPA
│  ├─ model/                     сущности Product, Supply, Batch
│  ├─ dto/                       тела запросов и ответов
│  └─ config/                    CORS для фронтенда
├─ src/main/resources/
│  └─ application.properties     настройки БД и порога истечения
├─ frontend/
│  ├─ .env                       VITE_API_URL
│  ├─ index.html
│  ├─ src/api/                   запросы к API и обработка ошибок
│  ├─ src/components/            Layout, StatusBadge, состояния загрузки/ошибок
│  ├─ src/pages/                 Новая поставка, Остатки, Партии
│  ├─ src/types/                 TypeScript-типы под контракт API
│  ├─ src/theme.ts               тема Chakra UI
│  └─ src/utils.ts               форматирование чисел, дат, склонений
├─ docker-compose.yml            PostgreSQL 16
├─ pom.xml                       Maven-проект бэкенда
└─ README.md
```

## Требования

- **JDK 17+** (рекомендуется именно 17 или 21 LTS)
- **Maven 3.9+**
- **Docker** и **Docker Compose**:
  - Windows/macOS — Docker Desktop;
  - Linux — Docker Engine + Compose plugin.
- **Node.js 18+** и **npm** — для фронтенда.
- Интернет при первом запуске: Maven и npm скачивают зависимости.

Проверка версий:

```bash
java -version
mvn -version
docker --version
docker compose version
node -v
npm -v
```

> Maven использует переменную `JAVA_HOME`. Если `java -version` и `mvn -version`
> показывают разные версии Java, задайте `JAVA_HOME` на JDK 17.

---

## Запуск на Windows

Все команды выполняются в **PowerShell**. Права администратора не нужны,
но Docker Desktop должен быть запущен.

### 1. База данных

```powershell
cd "C:\путь\к\bakery-delivery"
docker compose up -d
docker ps
```

В списке контейнеров должен появиться `bakery-db` с портом `5432`.

При первом создании контейнера PostgreSQL автоматически выполняет
`database/01_schema.sql` и `database/02_seed.sql`.

### 2. Бэкенд

В отдельном терминале:

```powershell
cd "C:\путь\к\bakery-delivery"
mvn spring-boot:run
```

Дождитесь строк:

```text
Tomcat started on port 8080 (http)
Started BakeryApplication in ... seconds
```

Проверка:

- API: <http://localhost:8080/api/products>
- Swagger UI: <http://localhost:8080/swagger-ui.html>

Первый запуск может занять несколько минут — Maven скачивает зависимости.
Windows может спросить разрешение брандмауэра для Java: разрешите доступ
для частных сетей, чтобы открывался `localhost:8080`.

### 3. Фронтенд

Во **втором** терминале:

```powershell
cd "C:\путь\к\bakery-delivery\frontend"
npm install
npm run dev
```

Откройте <http://localhost:5173> — приложение перенаправит на `/stock`.

> Все команды `npm` выполняются в папке `frontend`, а не в корне репозитория.

### Установка Maven на Windows (если не установлен)

Maven не требует установщика — достаточно zip-архива:

1. Скачайте **Binary zip archive** с <https://maven.apache.org/download.cgi>.
2. Распакуйте, например, в `C:\Tools\apache-maven-3.10.2`.
3. Пропишите `JAVA_HOME` и `PATH` (один раз, в обычном PowerShell):

```powershell
# подставьте свои пути: папку Maven и JDK 17
$mavenBin = "C:\Tools\apache-maven-3.10.2\bin"
$jdk17 = "C:\Program Files\Java\jdk-17"

[Environment]::SetEnvironmentVariable("JAVA_HOME", $jdk17, "User")

$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if ($userPath -notlike "*$mavenBin*") {
    [Environment]::SetEnvironmentVariable("Path", "$userPath;$mavenBin", "User")
}
```

4. Закройте и откройте терминал заново, проверьте:

```powershell
mvn -version
```

---

## Запуск на Linux

Пример для Ubuntu/Debian. На других дистрибутивах имена пакетов могут отличаться.

### 1. Установка зависимостей

```bash
# JDK 17 и Maven
sudo apt update
sudo apt install -y openjdk-17-jdk maven

# Docker (если ещё не установлен) — официальная инструкция:
# https://docs.docker.com/engine/install/
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"   # после этого перезайдите в систему

# Node.js 18+ и npm — удобнее через nvm:
# https://github.com/nvm-sh/nvm
```

Проверка:

```bash
java -version
mvn -version
docker compose version
node -v
npm -v
```

Если `JAVA_HOME` не задан:

```bash
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
# чтобы сохранить: добавьте строку в ~/.bashrc или ~/.zshrc
```

### 2. База данных

```bash
cd ~/путь/к/bakery-delivery
docker compose up -d
docker ps
```

### 3. Бэкенд

```bash
cd ~/путь/к/bakery-delivery
mvn spring-boot:run
```

Проверка: <http://localhost:8080/api/products> и
<http://localhost:8080/swagger-ui.html>.

### 4. Фронтенд

Во втором терминале:

```bash
cd ~/путь/к/bakery-delivery/frontend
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
подключение к PostgreSQL, порог истечения партии и вывод ошибок валидации.

CORS на бэкенде разрешён для:

- `http://localhost:5173` — Vite;
- `http://localhost:3000` — альтернативный порт фронтенда.

Если запускаете фронтенд на другом порту, добавьте его в `CorsConfig.java`.

---

## API

Базовый адрес: `http://localhost:8080`  
Авторизации пока нет, формат — JSON, кодировка UTF-8.

| Метод | URL | Что делает |
|---|---|---|
| GET | `/api/products` | справочник продуктов |
| POST | `/api/supplies` | принять поставку, создать партии |
| GET | `/api/stock` | остатки по продуктам: годные / истекающие / просроченные |
| GET | `/api/stock/batches` | остатки по партиям, оставшийся срок и статус |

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

Порог истечения настраивается в `application.properties`:

```properties
bakery.expiring-days=2
```

Партии с нулевым остатком в `/api/stock/batches` не попадают.
Сортировка уже приходит с бэкенда: раньше истекает — выше.

### Проверка через консоль

Linux/macOS:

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

- **Новая поставка** — номер поставки и динамический список позиций:
  добавление/удаление, выбор продукта, количество, необязательный срок хранения.
  Единица измерения подставляется по продукту. Есть валидация до отправки и
  понятные сообщения от бэкенда (400, 404, 409, нет связи). После успеха
  показывается карточка с созданными партиями и датами годности.
- **Остатки** — три сводные плашки (продуктов на складе, партий истекает,
  партий просрочено) и таблица остатков по продуктам.
- **Партии** — таблица партий: остаток, дата окончания срока, сколько осталось,
  цветной бейдж статуса. Истекающие и просроченные строки подкрашены.
- **Заказы, Стоп-лист, Горячие предложения** — пункты меню на будущие этапы,
  пока неактивны.

Во всех разделах есть индикаторы загрузки, пустые состояния и обработка ошибок сети.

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
добавьте `4173` в `CorsConfig.java`, либо проверяйте приложение через `npm run dev`.

---

## Пересоздание базы данных

У контейнера нет именованного volume, поэтому:

- сохранить данные между перезапусками: `docker compose stop` и `docker compose start`;
- пересоздать базу с нуля: `docker compose down && docker compose up -d`.

При пересоздании схема и справочник продуктов выполнятся заново.

---

## Частые проблемы

| Проблема | Решение |
|---|---|
| `mvn` не распознан | Maven не в `PATH` или терминал открыт до настройки. Откройте новый терминал, проверьте `mvn -version`. |
| `mvn -version` показывает Java 25 вместо 17 | Задайте `JAVA_HOME` на JDK 17 и откройте новый терминал. |
| Docker не запускается | Запустите Docker Desktop (Windows/macOS) или `sudo systemctl start docker` (Linux). |
| Порт 5432 занят | Остановите локальный PostgreSQL или измените порт в `docker-compose.yml` и `application.properties`. |
| Порт 8080 занят | Остановите другой процесс или задайте `server.port` в `application.properties`. |
| Порт 5173 занят | Vite запущен со `strictPort`; закройте старый процесс или поменяйте порт и CORS на бэкенде. |
| Ошибка CORS | Фронтенд должен работать на `localhost:5173` или `localhost:3000`, либо добавьте порт в `CorsConfig.java`. |
| Бэкенд падает на `ddl-auto=validate` | База не инициализирована: `docker compose down && docker compose up -d`. |
| Пустые остатки и партии | Это нормально до первой поставки. Создайте поставку на странице «Новая поставка». |
| В PowerShell `curl` ведёт себя странно | Используйте `curl.exe` или `Invoke-RestMethod`. |

---

## Данные и доступы

Все данные вымышленные. Авторизации и ролей пока нет.

Параметры БД для разработки:

```text
host:     localhost
port:     5432
database: bakery
user:     bakery
password: bakery
```

---

## Дальнейшие этапы

- заказы на выпечку с проверкой ингредиентов на складе;
- стоп-лист блюд;
- горячие предложения;
- уведомления об истекающих партиях;
- авторизация и роли (УП11).


удалю потом тут тест создания ветки и её отбражения