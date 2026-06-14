# Room Booking API

A RESTful backend for managing a **hierarchical tree of building locations**
(`Building > Floor > Room`) and a **room booking system** with rule enforcement
(capacity, department ownership, operating hours, and conflict-free scheduling).

Built with **NestJS 10 · TypeScript · TypeORM · PostgreSQL**, following a clean,
layered architecture with structured logging, centralised exception handling and
OpenAPI documentation.

> Design docs: [System Design](docs/system-design.md) ·
> [Database Design](docs/database-design.md)

## Features

- **Location hierarchy CRUD** with closure-table tree storage and full
  parent/type invariant enforcement (`BUILDING > FLOOR > ROOM`, with ROOMs
  nesting to any depth — rooms within rooms). Nested rooms' combined capacity
  cannot exceed their parent's capacity.
- **Tree & subtree retrieval** in a single query.
- **Booking engine** enforcing: room-type, active state, capacity, department
  ownership, operating hours, and overlap-free scheduling (inside a
  `SERIALIZABLE` transaction). Bookings carry a list of **invitee emails** who
  are notified on creation (via a swappable `IMailService`; currently log-only).
- **Departments & Users** management; rooms and users can belong to a department
  (nullable). User passwords are **bcrypt-hashed** and never returned.
- **Internationalisation (English + Vietnamese)** via `nestjs-i18n`. Every API
  message — business rules, not-found/forbidden errors, database and validation
  messages — is returned in the language requested by the `Accept-Language`
  header, defaulting to English. See [Internationalisation](#internationalisation).
- **Cross-cutting:** Winston logging (console + rotating files), **coordinated
  logging** via a per-request correlation id (`x-correlation-id`) threaded
  through every log line, **per-function execution-time** logging
  (`@LogExecutionTime`), global exception filter with a uniform error envelope,
  request/response logging, validated typed config, Helmet, CORS, URI versioning.
- **OpenAPI/Swagger** UI and **migrations + seed** scripts.

## Tech stack

| Concern        | Choice                          |
| -------------- | ------------------------------- |
| Language       | TypeScript (Node.js 20)         |
| Framework      | NestJS 10                       |
| ORM            | TypeORM 0.3 (closure-table tree)|
| Database       | PostgreSQL 16                   |
| Validation     | class-validator / class-transformer |
| i18n           | nestjs-i18n (English + Vietnamese) |
| Logging        | Winston + nest-winston          |
| API docs       | @nestjs/swagger (OpenAPI)       |

## Getting started

### 1. Prerequisites
- Node.js 20+
- PostgreSQL 16 (local install **or** Docker)

### 2. Install
```bash
npm install
cp .env.example .env   # then adjust credentials as needed
```

### 3. Start PostgreSQL
With Docker:
```bash
docker compose up -d
```
Or point `.env` at an existing PostgreSQL instance and create the database:
```sql
CREATE DATABASE room_booking;
```

### 4. Create the schema
```bash
npm run migration:run
```
> Alternatively, for quick local iteration only, set `DB_SYNCHRONIZE=true` in
> `.env` and the schema is auto-created from the entities on boot.

### 5. (Optional) Seed sample data
```bash
npm run seed     # 2 departments, 1 admin user, 1 building, 2 floors, 4 rooms
```
> The seeded admin (`admin@acme.com` / `Password123`) can be used to log in via
> `POST /api/v1/auth/login` and obtain a JWT for the protected endpoints.

### 6. Run
```bash
npm run start:dev      # watch mode
# or
npm run build && npm run start:prod
```

- API base URL: `http://localhost:3000/api/v1`
- Swagger UI: `http://localhost:3000/api/docs`
- Health: `http://localhost:3000/api/health`

## Configuration

All configuration comes from environment variables (validated by Joi at boot).
See [`.env.example`](.env.example):

| Variable          | Default        | Description                                  |
| ----------------- | -------------- | -------------------------------------------- |
| `APP_PORT`        | `3000`         | HTTP port                                    |
| `APP_GLOBAL_PREFIX` | `api`        | Global route prefix                          |
| `APP_TIMEZONE`    | `Asia/Ho_Chi_Minh` | IANA timezone for evaluating room operating hours & open days |
| `DB_HOST`/`DB_PORT` | `localhost`/`5432` | PostgreSQL connection                  |
| `DB_USERNAME`/`DB_PASSWORD`/`DB_NAME` | —    | PostgreSQL credentials                       |
| `DB_SYNCHRONIZE`  | `false`        | Auto-sync schema (dev only)                  |
| `DB_LOGGING`      | `false`        | Log SQL                                       |
| `LOG_LEVEL`       | `info`         | `error`/`warn`/`info`/`debug`/`verbose`      |
| `LOG_DIR`         | `logs`         | Directory for rotating log files             |

## API overview

All routes require a JWT (`Authorization: Bearer <token>`) except `POST /auth/login`
and `GET /health`. Access by role:

| Area        | `ADMIN` | `MANAGER` | `MEMBER`            |
| ----------- | ------- | --------- | ------------------- |
| Users       | ✅      | —         | —                   |
| Departments | ✅      | ✅        | —                   |
| Locations   | ✅      | ✅        | **read-only** (GET) |
| Bookings    | ✅      | ✅        | ✅                  |

`MEMBER`s may browse the location tree but cannot create, update or delete nodes.

### Auth
| Method & path                   | Description                              |
| ------------------------------- | ---------------------------------------- |
| `POST /auth/login`              | Authenticate (email + password) → JWT    |

### Departments
| Method & path                   | Description                              |
| ------------------------------- | ---------------------------------------- |
| `POST /departments`             | Create a department                      |
| `GET  /departments`             | List departments (`?isActive=`)          |
| `GET  /departments/:id`         | Get a department                         |
| `PATCH /departments/:id`        | Update a department                      |
| `DELETE /departments/:id`       | Delete (unassigns its rooms)             |

### Users
| Method & path                   | Description                              |
| ------------------------------- | ---------------------------------------- |
| `POST /users`                   | Create a user (password hashed)          |
| `GET  /users`                   | List users (`?departmentId=&role=&isActive=`) |
| `GET  /users/:id`               | Get a user                               |
| `PATCH /users/:id`              | Update a user                            |
| `DELETE /users/:id`             | Delete a user                            |

### Locations
| Method & path                   | Description                              |
| ------------------------------- | ---------------------------------------- |
| `POST /locations`               | Create a building / floor / room         |
| `GET  /locations/tree`          | Full tree (or subtree via `?rootId=`)    |
| `GET  /locations`               | Flat list (`?type=&departmentId=&isActive=`)|
| `GET  /locations/:id`           | Node + direct children                   |
| `PATCH /locations/:id`          | Update mutable attributes                |
| `DELETE /locations/:id`         | Delete node + descendants                |

### Bookings
| Method & path                     | Description                            |
| --------------------------------- | -------------------------------------- |
| `POST /bookings`                  | Create a booking (rule-checked)        |
| `GET  /bookings`                  | List (`?roomId=&status=&from=&to=&page=&limit=`) |
| `GET  /bookings/:id`              | Get a booking                          |
| `PATCH /bookings/:id/cancel`      | Cancel a booking                       |

See [`docs/api-examples.http`](docs/api-examples.http) for ready-to-run requests.

### Example: create a department, a room it owns, and book it
```bash
# Create a department (owner)
curl -X POST localhost:3000/api/v1/departments -H 'Content-Type: application/json' \
  -d '{"name":"Engineering"}'

# Create building → floor → room (room owned by the department; departmentId is optional)
curl -X POST localhost:3000/api/v1/locations -H 'Content-Type: application/json' \
  -d '{"name":"HQ","type":"BUILDING"}'

curl -X POST localhost:3000/api/v1/locations -H 'Content-Type: application/json' \
  -d '{"name":"Floor 1","type":"FLOOR","parentId":"<BUILDING_ID>"}'

curl -X POST localhost:3000/api/v1/locations -H 'Content-Type: application/json' \
  -d '{"name":"Room A","type":"ROOM","parentId":"<FLOOR_ID>","capacity":10,
       "openTime":"08:00","closeTime":"18:00","departmentId":"<DEPARTMENT_ID>"}'

# Book it (the authenticated user must belong to the room's owning department)
curl -X POST localhost:3000/api/v1/bookings -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <JWT>' \
  -d '{"roomId":"<ROOM_ID>","title":"Standup","organizer":"a@acme.com",
       "attendeesCount":6,"invitees":["alice@acme.com","bob@acme.com"],
       "startTime":"2026-06-15T09:00:00Z","endTime":"2026-06-15T09:30:00Z"}'
```

### Error envelope
Every error returns a consistent shape:
```json
{
  "statusCode": 422,
  "error": "Business Rule Violation",
  "message": "Attendees (12) exceed room capacity (10).",
  "path": "/api/v1/bookings",
  "timestamp": "2026-06-11T10:00:00.000Z"
}
```

### Internationalisation
All API messages are available in **English (`en`, default)** and
**Vietnamese (`vi`)**. The language is chosen from the `Accept-Language` request
header; an unknown or missing value falls back to English.

```bash
# Vietnamese
curl localhost:3000/api/v1/bookings -H 'Accept-Language: vi'
# -> {"statusCode":401,"message":"Thiếu bearer token.", ...}

# English (default)
curl localhost:3000/api/v1/bookings
# -> {"statusCode":401,"message":"Missing bearer token.", ...}
```

Translations live in [`src/i18n/<lang>/*.json`](src/i18n) (one file per domain:
`common`, `auth`, `user`, `department`, `location`, `booking`, `validation`).
Add a language by creating `src/i18n/<lang>/` with the same files — the loader
picks it up and `nest build` copies it to `dist/` automatically. Services and the
exception filter translate via `I18nService`/`I18nContext`; DTO validation uses
`i18nValidationMessage` helpers in [`src/utils/i18n-validation.ts`](src/utils/i18n-validation.ts).

> Note: invitation **emails** sent to attendees remain in English — they are an
> outbound notification, not a response to the requester.

## Scripts

| Script                       | Purpose                              |
| ---------------------------- | ------------------------------------ |
| `npm run start:dev`          | Run in watch mode                    |
| `npm run build`              | Compile to `dist/`                   |
| `npm test`                   | Unit tests                           |
| `npm run lint`               | ESLint (autofix)                     |
| `npm run migration:run`      | Apply migrations                     |
| `npm run migration:generate -- src/database/migrations/<Name>` | Generate a migration from entity changes |
| `npm run seed`               | Load sample data                     |

## Project structure

See [System Design §3](docs/system-design.md#3-module-structure) for the full
layered module layout.

## License

MIT
