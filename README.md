# Dexa WFH Attendance

Fullstack technical test for Dexa Group. One repository, two web apps on a shared backend:

- **WFH attendance (employees):** sign in, clock in once a day with a photo as proof of working
  from home, and look back at past clock-ins. The server, not the browser, records the date and
  time.
- **Employee monitoring (HR admins):** add, edit, deactivate and remove employees, and view
  everyone's submitted attendance (read-only), filtered by employee and date range.

The backend is NestJS microservices that talk over TCP behind an HTTP API gateway, on MySQL. The
front-end is React with its own component library.

![HR attendance monitoring: every clock-in with its photo](docs/screenshots/hr-attendance.jpg)

## Contents

- [How the brief is covered](#how-the-brief-is-covered)
- [Quick start](#quick-start)
- [Architecture](#architecture)
- [Database](#database)
- [API](#api)
- [Front-end](#front-end)
- [Design notes](#design-notes)
- [Testing](#testing)
- [Trade-offs and what I would do next](#trade-offs-and-what-i-would-do-next)
- [Running without Docker](#running-without-docker)

## How the brief is covered

| Brief                                                                     | Where                                                                                                                                                                                     |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript, NestJS, MySQL, React                                          | NestJS 12 services, MySQL 8.4, React 19 ([stack](#stack))                                                                                                                                 |
| **Backend i.** proper database structure                                  | Three schemas, one per service, with UUID keys, unique and lookup indexes, soft delete and migrations ([Database](#database))                                                             |
| **Backend ii.** connect to a database                                     | TypeORM over TLS, one least-privilege MySQL user per service ([docker/mysql/init](docker/mysql/init/01-create-databases.sh))                                                              |
| **Backend iii.** API with a microservices concept                         | `auth-service`, `employee-service` and `attendance-service` are separate TCP microservices; the `api-gateway` is the only HTTP entry point ([Architecture](#architecture))                |
| **Backend iv.** create, read, update, delete through the API              | `/api/employees`: list, detail, create, update, activate/deactivate, delete ([API](#api))                                                                                                 |
| **Frontend i.** pages in a JavaScript framework                           | React + Vite: sign-in, employee today/clock-in/history, HR employees/form/attendance ([Front-end](#front-end))                                                                            |
| **Frontend ii.** call the backend API                                     | Axios with a bearer-token interceptor and TanStack Query hooks per feature ([apps/web/src/features](apps/web/src/features))                                                               |
| **Frontend iii.** custom components                                       | No UI library: Button, inputs, Modal, Toast, DataTable, Pagination, DateRangeFilter, PhotoCapture and more ([apps/web/src/components/ui](apps/web/src/components/ui))                     |
| **Use case 1:** employees sign in and clock in with date, time and photo  | `POST /api/attendance`: the time comes from attendance-service's clock, the photo is checked by its file signature and stored privately ([Attendance and photos](#attendance-and-photos)) |
| **Use case 2:** HR adds and updates employees, views attendance read-only | HR portal at `/hr`; the API has no endpoint to edit or delete attendance, for anyone                                                                                                      |

## Quick start

Requires Docker with Compose.

```bash
docker compose up --build
```

| URL                              | What                                 |
| -------------------------------- | ------------------------------------ |
| http://localhost:8080            | Web app                              |
| http://localhost:3000/api/docs   | Swagger UI (try requests in-browser) |
| http://localhost:3000/api/health | Gateway and microservice health      |

It runs with no setup: development defaults (database passwords, JWT secret) are in
`docker-compose.yml`. To change them or the host ports, copy `.env.example` to `.env` (for
example `GATEWAY_HOST_PORT=3100 WEB_HOST_PORT=8180` if 3000 or 8080 is taken).

### Demo accounts

Seeded on first start, together with the past week of attendance for the five employees. Today
is left empty so you can clock in yourself.

| Role     | Email                       | Password       |
| -------- | --------------------------- | -------------- |
| HR admin | `hr.admin@example.com`      | `Admin@123`    |
| Employee | `budi.santoso@example.com`  | `Employee@123` |
| Employee | `dewi.lestari@example.com`  | `Employee@123` |
| Employee | `andi.pratama@example.com`  | `Employee@123` |
| Employee | `rina.wijaya@example.com`   | `Employee@123` |
| Employee | `fajar.nugroho@example.com` | `Employee@123` |

The sign-in page also has one-click buttons for these accounts. To hide them, set
`VITE_SHOW_DEMO_ACCOUNTS=false` in `.env` and rebuild (`docker compose up --build`).

**A two-minute tour:**

1. Sign in as Budi, open **Clock in**, take a photo (or choose an image file), add a note and
   submit. Trying again the same day is refused.
2. Sign in as the HR admin. In **Attendance**, Budi's clock-in is at the top; click the
   thumbnail to see the photo.
3. In **Employees**, add someone, edit them, deactivate them (they can no longer sign in), then
   delete them. Their past attendance stays visible, labelled "Deleted".

To start over with fresh data: `docker compose down -v && docker compose up --build`.

### Stack

| Layer    | Choice                                                                              |
| -------- | ----------------------------------------------------------------------------------- |
| Backend  | TypeScript, NestJS 12 (ESM), TCP microservices behind an HTTP API gateway, TypeORM  |
| Database | MySQL 8.4, one schema and one least-privilege user per service                      |
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, TanStack Query, React Hook Form + Zod |
| Tooling  | npm workspaces, Vitest, Testing Library, ESLint, Prettier, Docker Compose, nginx    |

## Architecture

```mermaid
flowchart LR
    browser["Browser<br/>React app"]

    subgraph web["web (nginx :8080)"]
        spa["Static files<br/>+ /api proxy"]
    end

    subgraph gateway["api-gateway (HTTP :3000)"]
        gw["REST controllers<br/>auth guard · roles<br/>validation · Swagger"]
        uploads[("uploads volume<br/>photos")]
    end

    subgraph services["TCP microservices"]
        auth["auth-service :4001<br/>accounts · login · JWT"]
        emp["employee-service :4002<br/>employee master data"]
        att["attendance-service :4003<br/>clock-ins"]
    end

    subgraph mysql["MySQL 8.4"]
        authdb[("auth_db")]
        empdb[("employee_db")]
        attdb[("attendance_db")]
    end

    browser -- HTTP / JSON --> spa
    spa -- "/api/*" --> gw
    gw -- "TCP" --> auth
    gw -- "TCP" --> emp
    gw -- "TCP" --> att
    gw --- uploads
    auth --> authdb
    emp --> empdb
    att --> attdb
```

- **The gateway is the only HTTP surface.** It validates input, checks the token and role, and
  composes responses that need data from several services, for example attendance rows with the
  employee's name. Services never call each other; only the gateway talks to them.
- **Services own their data.** Each one has its own schema and its own MySQL user, which is
  granted only that schema, so a service cannot read another service's tables even by mistake.
  They refer to each other's records by ID only.
- **Message patterns** (`auth.login`, `employee.create`, `attendance.clock-in`, …) and the
  request/response contracts live in the shared package `@dexa/shared`, so both sides of every
  TCP call use the same types.

### A clock-in, end to end

```mermaid
sequenceDiagram
    autonumber
    actor E as Employee
    participant W as Web app
    participant G as api-gateway
    participant A as auth-service
    participant T as attendance-service
    participant D as attendance_db

    E->>W: Take photo, add note, submit
    W->>G: POST /api/attendance (multipart, Bearer token)
    G->>A: auth.verify-token
    A-->>G: user (role EMPLOYEE, active)
    G->>G: check size (2 MB) and file signature (JPG/PNG/WEBP)
    G->>T: attendance.find-today
    T-->>G: none yet
    G->>G: save photo to uploads/yyyy/mm/uuid.ext
    G->>T: attendance.clock-in (employeeId, photoPath, notes)
    T->>T: clockInAt = now() · date in Asia/Jakarta
    T->>D: INSERT (unique employee_id + attendance_date)
    D-->>T: ok
    T-->>G: attendance
    G-->>W: 201 Created
    W-->>E: "Clocked in at 08:02 WIB"
```

If the insert fails (for example a second clock-in that raced past the check), the gateway
deletes the photo it saved and returns the error, so failed attempts leave no files behind.

## Database

Three schemas in one MySQL container. The dotted lines are references by ID across services:
they are not database foreign keys, because each service can only see its own schema.

```mermaid
erDiagram
    EMPLOYEES ||..o| USERS : "has login (employee_id)"
    EMPLOYEES ||..o{ ATTENDANCES : "clocks in (employee_id)"

    EMPLOYEES {
        char(36) id PK "employee_db"
        varchar(20) employee_code UK "EMP-0001"
        varchar(150) full_name
        varchar(191) email UK
        varchar(30) phone "nullable"
        varchar(100) department "indexed"
        varchar(100) position
        date join_date
        boolean is_active
        datetime created_at
        datetime updated_at
        datetime deleted_at "soft delete"
    }

    USERS {
        char(36) id PK "auth_db"
        char(36) employee_id UK
        varchar(191) email UK
        varchar(60) password_hash "bcrypt"
        enum role "EMPLOYEE | HR_ADMIN"
        boolean is_active
        datetime last_login_at "nullable"
        datetime created_at
        datetime updated_at
        datetime deleted_at "soft delete"
    }

    ATTENDANCES {
        char(36) id PK "attendance_db"
        char(36) employee_id "UK with attendance_date"
        date attendance_date "Asia/Jakarta working day, indexed"
        datetime clock_in_at "UTC, server time"
        varchar(255) photo_path
        varchar(500) notes "nullable"
        datetime created_at
    }
```

- **Why login is separate from the employee record:** an employee is HR master data; a user is
  a credential. Keeping them apart means the employee service never stores a password hash,
  and the auth service never stores HR data.
- **One clock-in per day** is enforced by the unique index on `(employee_id, attendance_date)`,
  not only by application code.
- **Times are stored in UTC** (MySQL runs with `--default-time-zone=+00:00`); the attendance date
  is the employee's working day in **Asia/Jakarta**, worked out on the server.
- **Primary keys are UUIDs** generated by the owning service, so IDs never clash across schemas.
- **Schema changes go through TypeORM migrations** (`synchronize` is off). Each service applies
  its pending migrations on startup. To create a new migration from entity changes:
  `npm run migration:generate -w @dexa/<service> -- src/database/migrations/<Name>`.
- The demo IDs are fixed in `@dexa/shared/demo-data`; that is how the three independent seeds
  point at the same people.

## API

All routes are under `/api`. Full request and response schemas, with examples, are in Swagger at
`/api/docs`. Every route needs a bearer token unless marked public.

| Method | Path                     | Who      | What                                                                            |
| ------ | ------------------------ | -------- | ------------------------------------------------------------------------------- |
| POST   | `/auth/login`            | public   | Email and password → JWT (8 h) and the user                                     |
| GET    | `/auth/me`               | any      | The signed-in user and their employee profile                                   |
| GET    | `/health`                | public   | Gateway status and a ping to each microservice                                  |
| POST   | `/attendance`            | employee | Clock in: `multipart/form-data` with `photo` (≤ 2 MB, JPG/PNG/WEBP) and `notes` |
| GET    | `/attendance/me/today`   | employee | Today's clock-in, or `null`                                                     |
| GET    | `/attendance/me`         | employee | Own history: `from`, `to`, `page`, `limit`                                      |
| GET    | `/attendance`            | HR admin | Everyone's attendance: `employeeId`, `from`, `to`, `page`, `limit`              |
| GET    | `/attendance/:id/photo`  | owner/HR | The photo file (404 for anyone else)                                            |
| GET    | `/employees`             | HR admin | List: `search` (name, email, code), `department`, `isActive`, `page`, `limit`   |
| GET    | `/employees/departments` | HR admin | Department names in use, for filters and suggestions                            |
| GET    | `/employees/:id`         | HR admin | One employee, with role and last sign-in                                        |
| POST   | `/employees`             | HR admin | Create an employee and their login                                              |
| PATCH  | `/employees/:id`         | HR admin | Update any field, including role and password                                   |
| PATCH  | `/employees/:id/status`  | HR admin | Activate or deactivate (a deactivated employee cannot sign in)                  |
| DELETE | `/employees/:id`         | HR admin | Soft delete                                                                     |

Lists return `{ data, meta: { page, limit, totalItems, totalPages } }`; `limit` is capped at 100.
Every error has the same shape:

```json
{ "statusCode": 409, "error": "Conflict", "message": "…", "path": "/api/…", "timestamp": "…" }
```

## Front-end

| Route                            | Who      | Page                                                                |
| -------------------------------- | -------- | ------------------------------------------------------------------- |
| `/login`                         | everyone | Sign-in; returns you to the page you first asked for                |
| `/dashboard`                     | employee | Today's status, your details and recent clock-ins                   |
| `/clock-in`                      | employee | Camera (or file picker on phones), preview, notes, upload progress  |
| `/history`                       | employee | Own clock-ins by date range, with photo preview                     |
| `/hr/employees`                  | HR admin | Search, filter by department and status, paginate, act on each row  |
| `/hr/employees/new`, `/:id/edit` | HR admin | Add or edit an employee                                             |
| `/hr/attendance`                 | HR admin | Everyone's clock-ins by employee and date range, with photo preview |

```
apps/web/src/
  app/              router (lazy-loaded pages), query client
  components/ui/    the component library: no MUI, AntD or similar
  components/layout app shell, page header
  features/         per-feature API hooks, schemas and pieces (auth, attendance, employees)
  pages/            one file per screen
  lib/              axios instance, session storage, time formatting, shared types
```

- **Custom components.** Every control is built here on Tailwind design tokens (OKLCH colours,
  type scale, spacing): Button, Input, Select, Textarea, Field, Badge, Modal (native
  `<dialog>`), Toast, DataTable, Pagination, DateRangeFilter, PhotoCapture, and the
  loading, empty and error panels. In development, `/dev/ui` shows them all in every state.
- **Data.** One Axios instance adds the bearer token and, on a 401, ends the session and sends
  the user to sign-in. TanStack Query caches server data; a mutation refreshes the lists it
  affects.
- **Forms** use React Hook Form with Zod schemas that mirror the API's rules, so most mistakes
  show before a request is sent. Server errors still map to the right field (a duplicate email
  shows under Email).
- **Routes are guarded by role**: an employee cannot open `/hr/*`, and the API enforces the same
  rules again.
- **Filters live in the URL** (`?from=…&to=…&employeeId=…&page=2`), so a filtered view survives
  a refresh and can be shared.
- **Every page has loading, empty and error states** and fits a phone screen (checked from
  320 px up): on narrow screens tables drop secondary columns and stack row actions instead of
  scrolling sideways.
- **Photos are private**: they are loaded with the bearer token and shown as object URLs, never
  as public image links.

## Design notes

### Why npm workspaces (and not Nest CLI monorepo mode)

NestJS 12 is ESM-only. Nest's monorepo mode shares libraries through tsconfig path aliases,
which Node cannot resolve at runtime under ESM without an extra bundling step. With npm
workspaces, `libs/shared` is a real package (`@dexa/shared`) that every app depends on and
imports by name. Each service also declares only its own dependencies, so its Docker image
installs only those (`npm ci -w`), the same independence you want from separate microservices.

### Authentication

- `POST /api/auth/login`: auth-service checks the bcrypt hash and returns a JWT valid for 8
  hours. Unknown email and wrong password give the same 401 and take the same time (a dummy
  bcrypt comparison), so the API does not reveal which emails exist. A deactivated account gets
  403, but only after the right password.
- Only auth-service holds `JWT_SECRET`. The gateway's global guard sends each bearer token to
  auth-service (`auth.verify-token` over TCP), which checks the signature **and** that the
  account is still active. Deactivating an employee therefore cuts off their existing session on
  the next request, at the cost of one internal TCP round trip (~2 ms) per request.
- Routes are protected by default; `@Public()` opts out and `@Roles(Role.HR_ADMIN)` restricts.

### Employees: one person, two services

An employee is master data in **employee-service** plus a login account in **auth-service** (same
email). There is no distributed transaction, so the gateway runs every write as a small saga:

| Action                                  | Step 1 (employee-service) | Step 2 (auth-service)    | If step 2 fails             |
| --------------------------------------- | ------------------------- | ------------------------ | --------------------------- |
| `POST /employees`                       | create employee           | create login account     | delete the new employee     |
| `PATCH /employees/:id` (email/role/pwd) | update employee           | update account           | revert the changed fields   |
| `PATCH /employees/:id/status`           | set `is_active`           | set account `is_active`  | restore the previous status |
| `DELETE /employees/:id` (soft)          | set `deleted_at`          | set account `deleted_at` | restore the employee        |

The client always gets the original error (409, 503, …). If a compensation itself fails, the
gateway logs `COMPENSATION FAILED …` with the IDs involved for manual cleanup.

Other rules:

- **Delete is soft**: the employee disappears from HR lists and can no longer sign in, but the
  rows are kept so attendance history keeps its names. Their email and employee code stay
  reserved.
- Employee codes are generated as `EMP-0001`, `EMP-0002`, … unless HR provides one.
- HR admins cannot deactivate, delete or change the role of their own account, so the last
  admin cannot lock everyone out.

### Attendance and photos

`POST /api/attendance` (employee, `multipart/form-data`: `photo`, optional `notes`):

1. The gateway receives the file in memory and checks it is present, **at most 2 MB** (413) and
   really a **JPG, PNG or WEBP**. The type check reads the file's first bytes; the file name and
   the browser's Content-Type are not trusted (415).
2. If the employee already clocked in today, it answers **409** before writing anything.
3. It stores the photo as `<UPLOAD_DIR>/<yyyy>/<mm>/<random uuid>.<ext>` (a Docker volume) and
   sends attendance-service **only that path**, never the image bytes over TCP.
4. attendance-service stamps the clock-in with **its own clock** and works out the date in
   **Asia/Jakarta**. The request cannot carry a time: an extra `clockInAt` field is a 400.
5. If step 4 fails, the gateway deletes the stored photo.

Photos show people at home, so they are **not** served as public static files.
`GET /api/attendance/:id/photo` streams a photo only to the employee it belongs to or to an HR
admin; anyone else gets 404.

### Errors between services

Services throw ordinary Nest exceptions; a shared `RpcErrorFilter` sends them over TCP as
`{ statusCode, error, message }`, and the gateway's `AllExceptionsFilter` turns them back into
HTTP responses. A service that does not answer in time gives **504**, one that cannot be reached
gives **503**, and unexpected errors give a generic 500 without internal details.

## Testing

```bash
npm test             # unit and component tests in every workspace
npm run test:e2e     # end-to-end against a running stack (see below)
npm run lint         # ESLint
npm run format:check # Prettier
npm run build        # type-check and build everything
```

- **Unit tests (Vitest)** cover each service's business rules (the same 401 for unknown emails
  and wrong passwords, cutting off deactivated accounts, employee code generation, one
  clock-in per day, Jakarta dates), the gateway's sagas and their
  compensations, photo validation and error mapping.
- **Component tests (Vitest, Testing Library, jsdom)** cover sign-in and the return-to-page
  redirect, clock-in, history filters, and the HR employee list, form and attendance pages,
  with the API mocked.
- **End-to-end** (`apps/api-gateway/test/attendance.e2e-spec.ts`) talks to the real gateway,
  microservices and MySQL over HTTP, without mocks. It creates a throwaway employee as HR, signs
  in as them, checks the photo rules, clocks in, checks the 409 on a second attempt and the HR
  view, then deletes the employee, so it can be rerun at any time. Point it at another address
  with `E2E_BASE_URL` (default `http://localhost:3000/api`).

## Trade-offs and what I would do next

Choices made for the scope of a take-home, and what I would change for production:

- **The token is kept in `localStorage`.** Simple, and it works the same in development and
  behind nginx, but any script injected into the page could read it. React escapes output and
  the app loads no third-party scripts, which lowers the risk. For production I would move to an
  httpOnly, SameSite cookie with CSRF protection, and add refresh tokens instead of one 8-hour
  token.
- **Every request checks the token with auth-service.** This costs one internal round trip, but
  deactivating an employee takes effect immediately. At larger scale, short-lived tokens plus a
  revocation list cached in the gateway would remove the round trip.
- **Sagas without an outbox.** A crash between a step and its compensation can leave an
  employee without a login (or the reverse); it is logged for manual cleanup. A transactional
  outbox or a periodic reconciliation job would close that gap.
- **Photos on a local Docker volume.** Fine for one gateway instance. With several, they would go
  to object storage (S3 or similar) served through short-lived signed URLs, with resizing and
  EXIF stripping on upload.
- **One MySQL container for three schemas.** Separate users and schemas keep the services apart
  and let each move to its own server later, but today the database is shared infrastructure.
- **Clock-in only, no clock-out.** The brief asks to capture the date and time with a photo, so
  each employee has one clock-in per day. Clock-out would be a second nullable timestamp.
- **HR admins don't clock in.** The brief describes two separate apps, so an HR account is for
  monitoring. Someone who is both would use two accounts, or the role model would change to
  allow both.
- **Not done yet:** rate limiting on sign-in, an audit log of HR changes, and a searchable
  employee picker on the attendance page (it currently lists the first 100 employees, the API's
  page-size limit). Employee search covers name, email and code, not position.

## Running without Docker

Requires Node 22.12+ and MySQL 8.

```bash
npm install
docker compose up -d mysql   # or use your own MySQL 8 and run docker/mysql/init by hand
npm run dev                  # builds @dexa/shared, then starts every service and Vite in watch mode
```

Each app reads an optional `.env` from its own folder; see the `.env.example` next to it. The Vite
dev server (http://localhost:5173) forwards `/api` to the gateway.

### Repository layout

```
apps/
  api-gateway/          HTTP REST API (/api), Swagger (/api/docs); talks to services over TCP
  auth-service/         TCP microservice: accounts, login, JWT (port 4001)
  employee-service/     TCP microservice: employee master data (port 4002)
  attendance-service/   TCP microservice: attendance records (port 4003)
  web/                  React front-end
libs/
  shared/               @dexa/shared: message patterns, contracts, enums, demo data
docker/                 Dockerfiles, nginx config, MySQL init script
docs/screenshots/       screenshots used in this README
```

## Screenshots

| Employee                                          | HR admin                                                |
| ------------------------------------------------- | ------------------------------------------------------- |
| ![Sign in](docs/screenshots/login.jpg)            | ![Employee list](docs/screenshots/hr-employees.jpg)     |
| ![Today](docs/screenshots/employee-dashboard.jpg) | ![Employee form](docs/screenshots/hr-employee-form.jpg) |
| ![Clock in](docs/screenshots/clock-in.jpg)        | ![Attendance](docs/screenshots/hr-attendance.jpg)       |
| ![History](docs/screenshots/history.jpg)          | ![Photo preview](docs/screenshots/photo-preview.jpg)    |
