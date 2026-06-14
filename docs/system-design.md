# System Design — Room Booking API

## 1. Overview

A RESTful backend that manages a **hierarchical tree of building locations**
(`Building > Floor > Room`, with rooms nestable to any depth) and a **room
booking system** that enforces business rules around capacity, department
ownership, operating hours (timezone-aware) and time-slot conflicts. Access is
secured with **JWT authentication and role-based authorization**, and every API
message is **bilingual (English + Vietnamese)**.

- **Runtime:** Node.js 20 + TypeScript
- **Framework:** NestJS 10 (modular, dependency-injected)
- **ORM:** TypeORM 0.3 (closure-table tree strategy)
- **Database:** PostgreSQL 16
- **Auth:** JWT (`@nestjs/jwt`) + global guards (RBAC)
- **i18n:** `nestjs-i18n` (`Accept-Language`, en/vi)
- **Docs:** OpenAPI / Swagger (served at `/api/docs`)

## 2. Architectural style — Layered architecture

The codebase follows a strict layered (n-tier) architecture. Each layer depends
only on the one beneath it, which keeps business rules independent of transport
and persistence concerns.

```
┌──────────────────────────────────────────────────────────┐
│  Presentation layer        Controllers + DTOs             │
│   - HTTP routing, status codes, OpenAPI annotations       │
│   - Request validation (class-validator) & serialization  │
├──────────────────────────────────────────────────────────┤
│  Application / Domain layer   Services                    │
│   - Business rules & invariants (hierarchy, booking rules)│
│   - Transaction orchestration                             │
├──────────────────────────────────────────────────────────┤
│  Data-access layer         TypeORM Repositories / Entities│
│   - Persistence, tree queries, SQL                        │
├──────────────────────────────────────────────────────────┤
│  Cross-cutting             Config, Logging, Filters,      │
│                            Interceptors, Exceptions       │
└──────────────────────────────────────────────────────────┘
```

### Request lifecycle

```
Client ──HTTP──▶ Guards ──▶ Controller ──▶ Service ──▶ Repository ──▶ PostgreSQL
                   │            │              │             │
            JwtAuthGuard   I18nValidationPipe Business   Closure-table
            RolesGuard     (DTO checks)       rules       tree queries
                   │            │              │
            LoggingInterceptor (timing)   BusinessRuleException
                   │                           │
            ErrorMiddleware (uniform, i18n-translated error envelope)
```

## 3. Source structure (layer-first)

The codebase is organised **by layer** (not by feature), with explicit
interface contracts between layers so each depends on an abstraction rather than
a concrete class. Wiring is done with NestJS dependency-injection tokens.

```
src/
├── app.ts                   # Entry point: bootstrap pipes, filters, interceptors, Swagger
├── app.module.ts            # Root module: config, i18n, logger, DB, JWT, guards, route modules
├── controllers/             # Presentation layer (HTTP routing + OpenAPI)
│   ├── auth.controller.ts   # POST /auth/login (public)
│   ├── department.controller.ts
│   ├── user.controller.ts
│   ├── location.controller.ts
│   ├── booking.controller.ts
│   └── health.controller.ts
├── services/                # Application/domain layer (business rules)
│   ├── auth.service.ts      # Credential check + JWT signing
│   ├── department.service.ts
│   ├── user.service.ts
│   ├── location.service.ts
│   ├── booking.service.ts
│   └── mail.service.ts      # LogMailService (invitee notifications; swappable transport)
├── repositories/            # Data-access layer (TypeORM)
│   ├── department.repository.ts
│   ├── user.repository.ts
│   ├── location.repository.ts
│   └── booking.repository.ts
├── interfaces/              # Contracts depended upon by the layers above
│   ├── services/            # I{Auth,Department,User,Location,Booking,Mail}Service (+ DI tokens)
│   ├── repositories/        # I{Department,User,Location,Booking}Repository (+ DI tokens)
│   └── models/              # IDepartment, IUser, ILocation, IBooking, enums, hierarchy rules
├── models/                  # TypeORM entities implementing the model interfaces
│   ├── department.model.ts
│   ├── user.model.ts        # password column is `select: false`
│   ├── location.model.ts    # Closure-table tree entity
│   └── booking.model.ts
├── routes/                  # NestJS feature modules (the "router" wiring)
│   ├── auth.routes.ts
│   ├── department.routes.ts # Exports DEPARTMENT_REPOSITORY for locations/users to reuse
│   ├── user.routes.ts
│   ├── location.routes.ts   # Binds controller ↔ service ↔ repository via tokens
│   └── booking.routes.ts    # Also binds MAIL_SERVICE
├── middlewares/             # Cross-cutting request handling (filters, guards, decorators)
│   ├── correlation.middleware.ts # Assigns/propagates the request correlation id
│   ├── jwt-auth.guard.ts    # Global JWT authentication (@Public bypass)
│   ├── roles.guard.ts       # Global role authorization (@Roles)
│   ├── auth.decorators.ts   # @Public / @Roles metadata decorators
│   ├── current-user.decorator.ts # @CurrentUser param decorator
│   ├── error.middleware.ts  # Global exception filter (uniform, i18n error envelope)
│   └── logging.interceptor.ts # Per-request logging
├── dto/                     # Request/response DTOs + validation (auth, user, department, location, booking)
├── i18n/                    # Translation files (en/ + vi/), one JSON per domain; copied to dist on build
├── config/                  # env (typed config + Joi), database (DataSource), logger (Winston)
├── utils/                   # helpers.ts, request-context.ts (ALS), request-lang.ts,
│                            #   i18n-validation.ts, log-execution-time.decorator.ts
└── database/
    ├── migrations/          # Versioned schema
    └── seeds/               # Sample data
```

### Dependency direction (Dependency Inversion)

```
Controller ──depends on──▶ ILocationService ◀──implements── LocationService
                                                                   │
                                                       depends on  ▼
                                              ILocationRepository ◀── LocationRepository
```

Controllers inject services by the `LOCATION_SERVICE` / `BOOKING_SERVICE`
tokens; services inject repositories by the `LOCATION_REPOSITORY` /
`BOOKING_REPOSITORY` tokens. Concrete classes are bound to those tokens in the
`routes/*.routes.ts` modules, so any layer can be swapped or mocked (the unit
tests inject a fake repository through its token).

> NestJS notes: `routes/*.routes.ts` are NestJS modules acting as the
> Express-style "router" for each resource; routing itself lives on the
> controller decorators. `app.ts` is the bootstrap entry and `app.module.ts` is
> the required root module. Request logging is an interceptor (the NestJS
> counterpart of logging middleware) and lives alongside the two middlewares.

## 4. Domain model & key decisions

### 4.1 Location hierarchy — closure table

A single `Location` entity represents every node, discriminated by a `type`
enum (`BUILDING`, `FLOOR`, `ROOM`). Persistence uses TypeORM's
**closure-table** strategy, which keeps the base table as a simple adjacency
list (`parentId`) plus a `locations_closure` table storing every
ancestor/descendant pair.

**Why closure table?**

| Strategy            | Subtree read | Insert | Move | Notes                              |
| ------------------- | ------------ | ------ | ---- | ---------------------------------- |
| Adjacency list      | N queries    | O(1)   | O(1) | Recursive reads are slow           |
| **Closure table**   | **1 join**   | O(d)   | O(d) | Fast reads, depth-agnostic ✅       |
| Nested set          | 1 query      | O(n)   | O(n) | Writes lock large ranges           |
| Materialized path   | 1 LIKE       | O(1)   | O(n) | Path maintenance on move           |

The hierarchy is read-heavy (render the tree, fetch a subtree), so the
closure table's fast, depth-independent reads are the best fit.

**Structural invariants** (enforced in `LocationsService`, not expressible in
SQL alone):
- `BUILDING` is always a root (no parent).
- `FLOOR` must be a child of a `BUILDING`.
- `ROOM` must be a child of a `FLOOR` **or of another `ROOM`** (rooms nest to
  any depth, e.g. a pod inside a hall); it is the only bookable node and must
  declare a `capacity`.
- Room-only attributes (`capacity`, `openTime`, `closeTime`, `departmentId`) are
  rejected on non-room nodes.
- **Capacity containment** — the combined `capacity` of a node's direct children
  may not exceed the node's own `capacity`. Enforced on create and on capacity
  updates, in both directions: adding/growing a child checks the parent's total;
  shrinking a node checks it still covers its children. (Relevant for nested
  rooms; parents without a capacity, e.g. floors, impose no limit.)

### 4.2 Bookings & rule engine

`BookingsService.create` enforces, in order:

1. **Valid window** — `endTime > startTime`, not in the past.
2. **Bookable target** — the location exists, is a `ROOM`, and is active.
3. **Capacity** — `attendeesCount <= room.capacity`.
4. **Department membership** — if the room is owned by a department
   (`departmentId`), the **authenticated user must belong to that same
   department** (their `user.departmentId` must match the room's). ADMINs bypass
   this check; rooms with no owner can be booked by anyone. The user is resolved
   from the JWT (`@CurrentUser`) and their current department read from the DB.
5. **Open days** — the booking's weekday(s) fall within the room's *effective*
   open days: the intersection of the room's own `openDays` with those of every
   ancestor (floor, building). A chain with no restriction is open every day.
6. **Operating hours** — the window falls within the room's `openTime..closeTime`
   on a single day (rooms without hours are always open).
7. **No overlap** — no existing `CONFIRMED` booking intersects the window.

> **Timezone:** booking instants are stored/compared as UTC, but rules 5–6
> evaluate the booking's *wall-clock* day and time in the configured business
> timezone (`APP_TIMEZONE`, default `Asia/Ho_Chi_Minh`) — room `openTime`,
> `closeTime` and `openDays` are local business values, not UTC. Conversion is
> DST-correct via `zonedParts` (platform Intl). E.g. with `Asia/Ho_Chi_Minh`, a
> booking at `06:00Z` is treated as `13:00` local.

After the booking is committed, every address in `invitees` is sent an
invitation through `IMailService`. Delivery is best-effort — a transport
failure is logged but never rolls back or fails the booking. The current
`LogMailService` only logs each message; swap in an SMTP/provider transport
behind the `MAIL_SERVICE` token without touching the booking logic.

Steps 2–6 plus the insert run inside a single **`SERIALIZABLE` transaction** so
two concurrent requests cannot both pass the overlap check and double-book a
room.

> **Open-days subset invariant** — `openDays` may be set at any level. A child's
> open days must be a subset of its parent's effective open days, enforced when
> creating or updating a location (and a parent cannot be narrowed below a day a
> descendant still uses). See [database-design §5](database-design.md#5-open-days-weekday-rule).

## 5. Cross-cutting concerns

### Exception handling
- The global error filter (`ErrorMiddleware`) converts every error into a uniform
  JSON envelope (`statusCode`, `error`, `message`, `path`, `timestamp`) and never
  leaks stack traces to clients.
- **Postgres error mapping** — *known, client-caused* failures become 4xx (unique
  violation `23505` → 409, foreign-key `23503` → 400). Any *other*
  `QueryFailedError` is treated as **unexpected infrastructure failure → 500**, so
  it is logged at `error` level with a stack and routed to `error-*.log`, while
  the client still gets a generic message.
- **Log level by severity** — client errors (4xx) are logged at `warn`; server
  errors (5xx) at `error` (with stack). Only `error`-level entries reach the
  dedicated `error-*.log`.
- `BusinessRuleException` (HTTP 422) distinguishes domain-rule failures from
  plain input-validation failures (HTTP 400).

### Internationalisation (i18n)
- Powered by `nestjs-i18n`. Translations live in `src/i18n/<lang>/*.json`
  (`en` + `vi`), grouped per domain; the language is resolved from the
  `Accept-Language` header via `AcceptLanguageResolver`, defaulting to `en`.
- **Where messages are translated:**
  - *Services & booking repository* throw already-translated strings via
    `I18nService` (language read from the request-scoped `I18nContext`).
  - *DTO validation* uses `i18nValidationMessage` (see
    `utils/i18n-validation.ts`); `I18nValidationPipe` emits i18n-encoded
    constraints which `ErrorMiddleware` translates into the uniform envelope.
  - *ErrorMiddleware* translates its own generic/database messages.
  - *Guards* (`JwtAuthGuard`, `RolesGuard`) run **before** nestjs-i18n's
    language interceptor, so they resolve the language directly from the header
    (`utils/request-lang.ts`) and pass it explicitly to `translate`.
- `nest build` copies `src/i18n/**/*.json` into `dist/` (configured in
  `nest-cli.json` assets).

### Logging
- **Winston** is the application-wide logger (via `nest-winston`), wired so all
  framework logs flow through it.
- Three transports: colourised **console**, a daily-rotating **application** log
  (14-day retention) and an error-only daily-rotating **error** log (30-day
  retention).
- A `LoggingInterceptor` emits one structured line per request
  (`method path status +latencyms`).
- **Coordinated logging (correlation id)** — `CorrelationMiddleware` assigns each
  request a correlation id (reused from an inbound `x-correlation-id` header or a
  fresh UUID, and echoed back on the response). The id is stored in an
  `AsyncLocalStorage` request context (`utils/request-context.ts`) and injected
  into every log entry by a Winston format — as a `correlationId` field (JSON
  files) and a `[id]` message prefix (console). All logs for one request — across
  middleware, controller, service and repository — therefore share one id, so a
  full request can be traced through the logs.
- **Function execution time** — the `@LogExecutionTime()` method decorator
  (`utils/log-execution-time.decorator.ts`) wraps a method, measures its duration
  with `process.hrtime`, and logs `Class.method completed|failed in X.XXms` under
  the `[Performance]` context (at `debug` level). Because it logs through the same
  logger, each timing line also carries the request's correlation id. Applied to
  the public service methods; timings are visible with `LOG_LEVEL=debug`.

### Configuration & validation
- `@nestjs/config` loads typed config; a **Joi schema** validates environment
  variables at boot — the app refuses to start when misconfigured (including a
  valid IANA `APP_TIMEZONE`).
- A global `I18nValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`)
  validates and shapes every payload and produces i18n-aware constraint messages.

### Authentication & authorization (RBAC)
- **Login** — `POST /auth/login` verifies the bcrypt password hash and returns a
  signed **JWT** carrying `{ sub, email, role }` (`AuthService` + `@nestjs/jwt`).
- **Global guards** (deny-by-default) run on every route via `APP_GUARD`, in
  order: `JwtAuthGuard` (verifies the `Authorization: Bearer` token and attaches
  the principal) then `RolesGuard` (checks `@Roles`). Routes opt out with
  `@Public()` (login, health). `@CurrentUser()` injects the principal.
- **Roles** — `ADMIN`, `MANAGER`, `MEMBER`. Access matrix:

  | Area        | ADMIN | MANAGER | MEMBER             |
  | ----------- | :---: | :-----: | ------------------ |
  | Users       | ✅    | —       | —                  |
  | Departments | ✅    | ✅      | —                  |
  | Locations   | ✅    | ✅      | read-only (GET)    |
  | Bookings    | ✅    | ✅      | ✅                 |

### Security & operations
- **Passwords** are hashed with bcrypt before persistence and stored in a
  `select: false` column, so the hash is never loaded by default queries nor
  returned by the API (responses are typed as `IUser`, which omits it).
- `helmet` sets secure HTTP headers; CORS enabled.
- URI API versioning (`/api/v1/...`).
- Graceful shutdown hooks enabled.

## 6. API surface

All routes require a JWT except `POST /api/v1/auth/login` and `GET /api/health`.

| Method & path                        | Purpose                                  |
| ------------------------------------ | ---------------------------------------- |
| `POST   /api/v1/auth/login`          | Authenticate, returns a JWT              |
| `POST   /api/v1/departments`         | Create a department                      |
| `GET    /api/v1/departments`         | List departments                         |
| `GET    /api/v1/departments/:id`     | Get a department                         |
| `PATCH  /api/v1/departments/:id`     | Update a department                      |
| `DELETE /api/v1/departments/:id`     | Delete a department (unassigns its rooms)|
| `POST   /api/v1/users`               | Create a user (password hashed)          |
| `GET    /api/v1/users`               | List users                               |
| `GET    /api/v1/users/:id`           | Get a user                               |
| `PATCH  /api/v1/users/:id`           | Update a user                            |
| `DELETE /api/v1/users/:id`           | Delete a user                            |
| `POST   /api/v1/locations`           | Create a node (building/floor/room)      |
| `GET    /api/v1/locations/tree`      | Full tree (or subtree via `?rootId=`)    |
| `GET    /api/v1/locations`           | Flat, filterable list                    |
| `GET    /api/v1/locations/:id`       | Node + direct children                   |
| `PATCH  /api/v1/locations/:id`       | Update mutable attributes                |
| `DELETE /api/v1/locations/:id`       | Delete node + descendants (cascade)      |
| `POST   /api/v1/bookings`            | Create a booking (rule-checked)          |
| `GET    /api/v1/bookings`            | List bookings (filter + paginate)        |
| `GET    /api/v1/bookings/:id`        | Get a booking                            |
| `PATCH  /api/v1/bookings/:id/cancel` | Cancel a booking (frees the slot)        |
| `GET    /api/health`                 | Liveness probe                           |

## 7. Future extensions

- **Real email transport** — replace `LogMailService` with an SMTP/provider
  implementation behind the `MAIL_SERVICE` token (invitee notifications).
- **Recurring bookings** and calendar (iCal) export.
- **Exclusion constraint** — a Postgres `tstzrange` GiST `EXCLUDE` constraint to
  enforce non-overlap at the database level as defence-in-depth.
- **Move/relabel** subtree operations with closure-table maintenance.
- Caching of the (read-heavy) location tree.
