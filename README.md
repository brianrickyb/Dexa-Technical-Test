# Dexa WFH Attendance

Fullstack technical test for Dexa Group: a **WFH employee attendance** app and an **HR employee
monitoring** app, built as NestJS microservices on MySQL with a React front-end.

> Work in progress. This README grows with each phase; the final version covers the architecture,
> ERD, API and trade-offs.

## Stack

| Layer    | Choice                                                                    |
| -------- | ------------------------------------------------------------------------- |
| Backend  | TypeScript, NestJS 12 (ESM), TCP microservices behind an HTTP API gateway |
| Database | MySQL 8.4, one schema and one least-privilege DB user per service         |
| Frontend | React 19, Vite, Tailwind CSS                                              |
| Tooling  | npm workspaces, Vitest, ESLint, Prettier, Docker Compose                  |

## Repository layout

```
apps/
  api-gateway/          HTTP REST API (/api), Swagger (/api/docs); talks to services over TCP
  auth-service/         TCP microservice: credentials, login, JWT (port 4001)
  employee-service/     TCP microservice: employee master data (port 4002)
  attendance-service/   TCP microservice: attendance records (port 4003)
  web/                  React front-end
libs/
  shared/               @dexa/shared: message patterns, DI tokens, enums, shared types
docker/                 Dockerfiles, nginx config, MySQL init script
```

### Why npm workspaces (and not Nest CLI monorepo mode)

NestJS 12 is ESM-only. Nest's monorepo mode shares libraries through tsconfig path aliases,
which Node cannot resolve at runtime under ESM without an extra bundling step. With npm
workspaces, `libs/shared` is a real package (`@dexa/shared`) that every app depends on and
imports by name. Each service also declares only its own dependencies, so its Docker image
installs only those (`npm ci -w`), the same independence you want from separate microservices.

## Running it

### Docker (everything)

```bash
docker compose up --build
```

| URL                              | What                        |
| -------------------------------- | --------------------------- |
| http://localhost:8080            | Web app                     |
| http://localhost:3000/api/health | Gateway + microservice ping |
| http://localhost:3000/api/docs   | Swagger UI                  |

Defaults work out of the box. To change passwords or host ports, copy `.env.example` to `.env`
(for example `GATEWAY_HOST_PORT=3100 WEB_HOST_PORT=8180` if 3000/8080 are taken).

### Manual (Node 22.12+ on the host)

```bash
npm install
docker compose up -d mysql   # or use your own MySQL 8 and run docker/mysql/init by hand
npm run dev                  # builds @dexa/shared, then starts all services + Vite in watch mode
```

Each app reads an optional `.env` from its own folder; see the `.env.example` next to it.
The Vite dev server (http://localhost:5173) proxies `/api` to the gateway.

### Demo accounts

Seeded automatically on first start (`SEED_DEMO_DATA=true`), together with the last week of
attendance for the five employees. Today is left empty so you can clock in live.

| Role     | Email                       | Password       |
| -------- | --------------------------- | -------------- |
| HR admin | `hr.admin@example.com`      | `Admin@123`    |
| Employee | `budi.santoso@example.com`  | `Employee@123` |
| Employee | `dewi.lestari@example.com`  | `Employee@123` |
| Employee | `andi.pratama@example.com`  | `Employee@123` |
| Employee | `rina.wijaya@example.com`   | `Employee@123` |
| Employee | `fajar.nugroho@example.com` | `Employee@123` |

To reset everything: `docker compose down -v && docker compose up --build`.

### Checks

```bash
npm test             # unit tests in every workspace
npm run test:e2e     # end-to-end against a running stack (see below)
npm run lint         # ESLint
npm run format:check # Prettier
```

The e2e test (`apps/api-gateway/test/attendance.e2e-spec.ts`) talks to the real gateway,
microservices and MySQL over HTTP, without mocks. It creates a throwaway employee as HR, logs in
as them, checks the photo rules, clocks in, checks the 409 on a second attempt and the HR
monitoring view, then soft-deletes the employee, so it can be rerun at any time. Point it at
another address with `E2E_BASE_URL` (default `http://localhost:3000/api`).

## Design notes (so far)

### Database: one schema per service

`auth_db` (users), `employee_db` (employees) and `attendance_db` (attendances) live in one
MySQL container, but each service connects with its own MySQL user that is only granted its own
schema. A service cannot join or even read another service's tables; services refer to each
other by ID only, and the gateway composes data when a screen needs both.

- Schema changes go through TypeORM migrations (`synchronize` is off). Each service applies its
  pending migrations on startup; `npm run migration:generate -w @dexa/<service> -- src/database/migrations/<Name>`
  creates new ones from entity changes.
- Timestamps are stored in UTC (MySQL runs with `--default-time-zone=+00:00`). The attendance
  date is the employee's working day in **Asia/Jakarta**, derived on the server.
- Primary keys are UUIDs generated by the owning service, so IDs never clash across databases.
- The demo IDs are fixed in `@dexa/shared/demo-data`; that is how the three independent seeds
  point at the same people.
- Connections use TLS (MySQL 8.4's `caching_sha2_password` needs either TLS or an RSA key
  exchange over plain TCP).

### Authentication

- `POST /api/auth/login` → auth-service checks the bcrypt hash and returns a JWT (8 h).
  Unknown email and wrong password give the same 401 and take the same time (a dummy bcrypt
  comparison), so the API does not reveal which emails exist. A deactivated account gets 403,
  but only after the right password.
- Only auth-service holds `JWT_SECRET`. The gateway's global guard sends each bearer token to
  auth-service (`auth.verify-token` over TCP), which checks the signature **and** that the
  account is still active. Deactivating an employee therefore cuts off an existing session on
  its next request, at the cost of one internal TCP round trip (~2 ms) per request.
- Routes are protected by default; `@Public()` opts out and `@Roles(Role.HR_ADMIN)` restricts.

### Employees: one person, two services

An employee is master data in **employee-service** plus a login account in **auth-service**
(same email). HR endpoints (`/api/employees`, HR admin only) are orchestrated by the gateway.
There is no distributed transaction, so every write is a small saga:

| Action                                  | Step 1 (employee-service) | Step 2 (auth-service)    | If step 2 fails             |
| --------------------------------------- | ------------------------- | ------------------------ | --------------------------- |
| `POST /employees`                       | create employee           | create login account     | delete the new employee     |
| `PATCH /employees/:id` (email/role/pwd) | update employee           | update account           | revert the changed fields   |
| `PATCH /employees/:id/status`           | set `is_active`           | set account `is_active`  | restore the previous status |
| `DELETE /employees/:id` (soft)          | set `deleted_at`          | set account `deleted_at` | restore the employee        |

The client always gets the original error (409, 503...). If a compensation itself fails, the
gateway logs `COMPENSATION FAILED ...` with the IDs involved for manual cleanup; with more time
this would become a transactional outbox or a reconciliation job.

Other rules:

- **Delete is soft**: the employee disappears from HR lists and can no longer log in, but rows
  are kept so attendance history keeps its names. Their email and employee code stay reserved.
- Employee codes are generated as `EMP-0001`, `EMP-0002`, ... unless HR provides one.
- HR admins cannot deactivate, delete or change the role of their own account, so the last
  admin cannot lock everyone out.
- List and detail responses include the employee's `role` and `lastLoginAt`, fetched from
  auth-service in one batch call per page. `GET /api/auth/me` adds the employee profile.

### Attendance and photo upload

`POST /api/attendance` (employee, `multipart/form-data`: `photo`, optional `notes`):

1. The gateway receives the file in memory (Multer) and checks it is present, **at most
   2 MB** (413) and really a **JPG, PNG or WEBP**. The type check reads the file's first
   bytes; the file name and the browser's Content-Type are not trusted (415).
2. If the employee already clocked in today, it answers **409** before writing anything.
3. It stores the photo as `<UPLOAD_DIR>/<yyyy>/<mm>/<random uuid>.<ext>` (a Docker volume)
   and sends attendance-service **only that path**, never the image bytes over TCP.
4. attendance-service stamps the clock-in with **its own clock** and derives the date in
   **Asia/Jakarta**. The request cannot carry a time (an extra `clockInAt` field is a 400).
   A unique index on `(employee_id, attendance_date)` keeps one clock-in per day even if two
   requests race.
5. If step 4 fails, the gateway deletes the stored photo, so failed attempts leave no files.

Photos show people at home, so they are **not** served as public static files.
`GET /api/attendance/:id/photo` streams a photo only to the employee it belongs to or to an
HR admin (anyone else gets 404). The front-end loads it with the bearer token.

HR reads everyone's attendance with `GET /api/attendance?employeeId&from&to&page&limit`,
including each employee's name (also for employees deleted later). There is no endpoint
to edit or delete attendance, for HR or anyone else.

### Errors

Every error response has the same shape:

```json
{ "statusCode": 409, "error": "Conflict", "message": "…", "path": "/api/…", "timestamp": "…" }
```

Services throw ordinary Nest exceptions; a shared `RpcErrorFilter` sends them over TCP as
`{ statusCode, error, message }` and the gateway's `AllExceptionsFilter` turns them back into
HTTP responses. A service that does not answer in time gives **504** and one that cannot be
reached gives **503**; unexpected errors give a generic 500 without internals.
