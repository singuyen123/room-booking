# Database Design — Room Booking API

PostgreSQL 16. All identifiers are UUIDs (`uuid_generate_v4()`); all timestamps
are `timestamptz` (UTC).

## 1. Entity-Relationship Diagram

```
                        ┌───────────────────────────────┐
                        │            locations          │
                        ├───────────────────────────────┤
            ┌──────────▶│ id            uuid  PK         │◀────────┐
            │           │ name          varchar(150)     │         │
            │           │ type          enum(B/F/R)      │         │
            │  parentId  │ description   text             │         │ id_ancestor
            │  (self FK) │ capacity      int    (room)    │         │ id_descendant
            │           │ openTime      time   (room)    │         │ (self refs)
            │           │ closeTime     time   (room)    │         │
            │           │ openDays      enum[] (any lvl) │         │
            │           │ departmentId  uuid FK (room)   │         │
            │           │ isActive      boolean          │         │
            │           │ parentId      uuid  FK ─────────┘         │
            │           │ createdAt     timestamptz       │        │
            │           │ updatedAt     timestamptz       │        │
            │           └───────────────┬───────────────┘         │
            │                           │ 1                        │
            │                           │                          │
            │                           │ N (roomId)               │
            │                  ┌────────▼────────────┐    ┌────────┴──────────┐
            │                  │      bookings       │    │ locations_closure │
            │                  ├─────────────────────┤    ├───────────────────┤
            │                  │ id        uuid PK    │    │ id_ancestor   FK  │
            │                  │ roomId    uuid FK ───┘    │ id_descendant FK  │
            │                  │ title     varchar    │    │ PK(anc, desc)     │
            │                  │ organizer varchar    │    └───────────────────┘
            │                  │ attendeesCount int   │
            │                  │ invitees  varchar[]  │
            │                  │ startTime timestamptz│
            │                  │ endTime   timestamptz│
            │                  │ status    enum       │
            │                  │ notes     text       │
            │                  │ createdAt timestamptz│
            │                  │ updatedAt timestamptz│
            │                  └─────────────────────┘
            └── locations.parentId references locations.id (ON DELETE CASCADE)
```

> The diagram focuses on the tree + bookings. The `departments` and `users`
> tables (both referenced by `departmentId` FKs, `ON DELETE SET NULL`) are
> detailed in §2.2 and §2.3.

## 2. Tables

### 2.1 `locations`

The single table backing the whole hierarchy; node kind is discriminated by
`type`. Room-specific columns are nullable because they only apply to `ROOM`
nodes (enforced in the service layer).

| Column        | Type                  | Null | Default              | Notes                                   |
| ------------- | --------------------- | ---- | -------------------- | --------------------------------------- |
| `id`          | uuid                  | NO   | `uuid_generate_v4()` | Primary key                             |
| `name`        | varchar(150)          | NO   |                      |                                         |
| `type`        | enum(`locations_type_enum`) | NO |                | `BUILDING` \| `FLOOR` \| `ROOM`         |
| `description` | text                  | YES  |                      |                                         |
| `capacity`    | int                   | YES  |                      | Required for `ROOM`; children's combined capacity may not exceed it (service-enforced) |
| `openTime`    | time                  | YES  |                      | Room operating hours start              |
| `closeTime`   | time                  | YES  |                      | Room operating hours end                |
| `openDays`    | `locations_open_days_enum[]` | YES |               | Weekdays the location is open (multi). Null = every day. Any level. |
| `departmentId`| uuid                  | YES  |                      | Owning department (ROOM). FK → `departments.id`, `ON DELETE SET NULL` |
| `isActive`    | boolean               | NO   | `true`               | Inactive rooms cannot be booked         |
| `parentId`    | uuid                  | YES  |                      | FK → `locations.id`, `ON DELETE CASCADE`|
| `createdAt`   | timestamptz           | NO   | `now()`              |                                         |
| `updatedAt`   | timestamptz           | NO   | `now()`              |                                         |

**Indexes:** `IDX_locations_type (type)`, `IDX_locations_departmentId (departmentId)`.

### 2.2 `departments`

An organisational unit that can own rooms. A ROOM's `departmentId` references a
row here (nullable). When set, only that department may book the room.

| Column        | Type         | Null | Default              | Notes                  |
| ------------- | ------------ | ---- | -------------------- | ---------------------- |
| `id`          | uuid         | NO   | `uuid_generate_v4()` | Primary key            |
| `name`        | varchar(120) | NO   |                      | Unique                 |
| `description` | text         | YES  |                      |                        |
| `isActive`    | boolean      | NO   | `true`               |                        |
| `createdAt`   | timestamptz  | NO   | `now()`              |                        |
| `updatedAt`   | timestamptz  | NO   | `now()`              |                        |

**Constraints:** `UQ_departments_name (name)`.

### 2.3 `users`

Application users. The password is stored **hashed** (bcrypt) in a column that
is `select: false`, so it is never loaded by default queries nor returned by the
API. A user optionally belongs to a department.

| Column        | Type                      | Null | Default              | Notes                       |
| ------------- | ------------------------- | ---- | -------------------- | --------------------------- |
| `id`          | uuid                      | NO   | `uuid_generate_v4()` | Primary key                 |
| `name`        | varchar(150)              | NO   |                      |                             |
| `email`       | varchar(180)              | NO   |                      | Unique                      |
| `phone`       | varchar(30)               | YES  |                      |                             |
| `password`    | varchar(255)              | NO   |                      | bcrypt hash (never exposed) |
| `departmentId`| uuid                      | YES  |                      | FK → `departments.id`, `ON DELETE SET NULL` |
| `role`        | enum(`users_role_enum`)   | NO   | `MEMBER`             | `ADMIN` \| `MANAGER` \| `MEMBER` |
| `isActive`    | boolean                   | NO   | `true`               |                             |
| `createdAt`   | timestamptz               | NO   | `now()`              |                             |
| `updatedAt`   | timestamptz               | NO   | `now()`              |                             |

**Indexes:** `IDX_users_email (email, unique)`, `IDX_users_departmentId (departmentId)`.

### 2.4 `locations_closure`

TypeORM-managed closure table storing every ancestor → descendant pair
(including self-pairs). Enables single-join subtree and ancestry reads.

| Column          | Type | Null | Notes                                  |
| --------------- | ---- | ---- | -------------------------------------- |
| `id_ancestor`   | uuid | NO   | FK → `locations.id`, `ON DELETE CASCADE` |
| `id_descendant` | uuid | NO   | FK → `locations.id`, `ON DELETE CASCADE` |

**Primary key:** (`id_ancestor`, `id_descendant`). Indexed on both columns.

Example for `Building → Floor → Room`:

| id_ancestor | id_descendant |
| ----------- | ------------- |
| Building    | Building      |
| Building    | Floor         |
| Building    | Room          |
| Floor       | Floor         |
| Floor       | Room          |
| Room        | Room          |

### 2.5 `bookings`

| Column           | Type                          | Null | Default              | Notes                          |
| ---------------- | ----------------------------- | ---- | -------------------- | ------------------------------ |
| `id`             | uuid                          | NO   | `uuid_generate_v4()` | Primary key                    |
| `roomId`         | uuid                          | NO   |                      | FK → `locations.id`, cascade   |
| `title`          | varchar(200)                  | NO   |                      |                                |
| `organizer`      | varchar(150)                  | NO   |                      |                                |
| `attendeesCount` | int                           | NO   |                      | ≤ room capacity                |
| `invitees`       | varchar(320)[]                | NO   | `'{}'`               | Invited emails; each notified  |
| `startTime`      | timestamptz                   | NO   |                      |                                |
| `endTime`        | timestamptz                   | NO   |                      | > `startTime`                  |
| `status`         | enum(`bookings_status_enum`)  | NO   | `CONFIRMED`          | `CONFIRMED` \| `CANCELLED`     |
| `notes`          | text                          | YES  |                      |                                |
| `createdAt`      | timestamptz                   | NO   | `now()`              |                                |
| `updatedAt`      | timestamptz                   | NO   | `now()`              |                                |

**Indexes:**
- `IDX_bookings_room_window (roomId, startTime, endTime)` — accelerates the
  overlap-detection query.
- `IDX_bookings_status (status)`.

## 3. Relationships

| Relationship                         | Cardinality | On delete |
| ------------------------------------ | ----------- | --------- |
| `locations.parentId → locations.id`     | self, 1:N   | CASCADE   |
| `locations_closure.* → locations.id`    | M:N (tree)  | CASCADE   |
| `locations.departmentId → departments.id` | N:1       | SET NULL  |
| `users.departmentId → departments.id`   | N:1         | SET NULL  |
| `bookings.roomId → locations.id`        | N:1         | CASCADE   |

Deleting a location removes its entire subtree (via the closure-table cascade)
and every booking attached to any removed room.

## 4. Booking overlap rule

Two bookings for the same room conflict when their time ranges intersect:

```sql
SELECT 1 FROM bookings
WHERE "roomId" = :roomId
  AND status = 'CONFIRMED'
  AND "startTime" < :newEnd
  AND "endTime"   > :newStart;
```

Enforced inside a `SERIALIZABLE` transaction in `BookingsService`. A future
hardening step is a native Postgres exclusion constraint:

```sql
ALTER TABLE bookings
  ADD CONSTRAINT no_overlap
  EXCLUDE USING gist (
    "roomId" WITH =,
    tstzrange("startTime", "endTime") WITH &&
  ) WHERE (status = 'CONFIRMED');
```

## 5. Open-days (weekday) rule

`openDays` is a multi-select set of weekdays
(`locations_open_days_enum[]` = `MON…SUN`) that a location is open. It can be set
at **any** level (building, floor, room); `null` means open every day.

Two invariants are enforced in the service layer (not expressible in SQL alone):

1. **Subset rule** — a child's open days must be a subset of its parent's
   effective open days. Equivalently, a location's *effective* open days are the
   **intersection** of its own and every ancestor's specified `openDays`
   (`null` levels are ignored; all-`null` means every day).
2. **Booking rule** — a booking's weekday(s) must be within the room's effective
   open days.

```
HQ Building  openDays = [MON,TUE,WED]
└── First Floor  openDays = [MON,WED]        ⊆ building ✓
    └── Room  openDays = [WED]               ⊆ floor ✓   → bookable only on Wed
```

Narrowing a parent that would leave a descendant open on a now-closed day is
rejected, keeping the tree consistent.

## 6. Migrations & seeding

- Schema is created by versioned migrations (`npm run migration:run`), in order:
  1. `InitialSchema` — locations, bookings, closure table.
  2. `AddLocationOpenDateRange` → `ReplaceOpenRangeWithOpenDays` — the date range
     was superseded by the `openDays` weekday set.
  3. `AddDepartmentsAndLocationOwner` — `departments` table + `locations.departmentId`.
  4. `AddUsers` — `users` table (roles, hashed password).
  5. `DropBookingDepartment` — removed the old free-text `bookings.department`
     (department is now derived from the booking user).
  6. `AddBookingInvitees` — `bookings.invitees` email array.
- `npm run seed` loads sample data: 2 departments, 1 admin user, 1 building,
  2 floors, 4 rooms, with example open-day restrictions and an owned room.
- For rapid local iteration only, `DB_SYNCHRONIZE=true` lets TypeORM derive the
  schema directly from entities (never use in production).
