# MediFlow Technical Documentation

MediFlow is a multi-branch healthcare and diagnostic centre management application for a fictional assessment. It connects patients, doctors and staff through role-based web workspaces.

## Features

| Area | Functionality |
| --- | --- |
| Authentication | Patient registration, sign-in, JWT authentication and role-based access |
| Appointments | Book and reschedule visits, check in patients, start consultations and complete visits |
| Doctor workspace | Manage assigned appointments, consultation notes, availability and diagnostic requests |
| Patient records | Track personal appointments and approved reports; checkout updates the last-visit date and branch |
| Diagnostics | Track test orders, submit results and release reports through a separate approver |
| Billing | Create invoices and record payments against outstanding balances |
| Notifications | In-app notifications and live workspace refresh via Socket.IO |
| Interface | Responsive React screens and a saved light/dark theme preference |
| Audit | Record important operations in the database |

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, CSS, React Router, Socket.IO client |
| Backend | Node.js, Express, Socket.IO |
| Database | PostgreSQL on Supabase, `pg`, parameterised SQL |
| Security | JWT, bcrypt, Helmet, CORS and rate-limited authentication |
| API documentation | Swagger UI and OpenAPI 3 |
| Testing | Node.js test runner with PostgreSQL integration tests |

## Local setup

### 1. Prerequisites

Install Git and Node.js 20.19 or later (22+ recommended). You also need a Supabase PostgreSQL project. In the Supabase dashboard, open **Connect**, select **Session pooler** and copy the connection URI for port 5432. Keep the database password private.

### 2. Clone and install the backend

Run from a terminal:

```bash
git clone https://github.com/shakibprince83/MediFlow.git
cd MediFlow/backend
npm ci
cp .env.example .env
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

Generate a JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Edit `backend/.env`. Replace the placeholders with your own values:

```dotenv
PORT=4000
DATABASE_URL=postgresql://postgres.PROJECT_REF:ENCODED_PASSWORD@POOLER_HOST:5432/postgres
DATABASE_SSL=true
JWT_SECRET=YOUR_RANDOM_SECRET
CLIENT_ORIGIN=http://localhost:5173
SEED_DEMO=true
```

URL-encode special characters in the database password. If TLS verification fails, configure the trusted Supabase certificate using `DATABASE_SSL_CA_FILE` or `DATABASE_SSL_CA`. See [Supabase setup](SUPABASE_SETUP.md) for details. Never commit `.env` or disable certificate verification.

### 3. Initialise the database and start the API

From `backend`, run:

```bash
npm run db:setup
npm run dev
```

Use `SEED_DEMO=true` only for a fresh fictional assessment database. Set it to `false` after seeding. The setup command creates the `mediflow` schema and optionally inserts demo records.

Check [API health](http://localhost:4000/api/health). A successful response contains `{"status":"ok","database":"connected"}`.

### 4. Start the frontend

Open a second terminal at the repository root:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

On PowerShell, use `Copy-Item .env.example .env`. Confirm `frontend/.env` contains:

```dotenv
VITE_API_URL=http://localhost:4000/api
```

Open the URL printed by Vite, normally [http://localhost:5173](http://localhost:5173). If Vite uses a different port, update `CLIENT_ORIGIN` in the backend and restart it. Restart Vite after changing its environment file.

## Demo accounts

After seeding a fresh assessment database, use these fictional accounts. The shared demo password is `MediFlowDemo123!`.

| Role | Email |
| --- | --- |
| Admin | admin@mediflow.test |
| Receptionist | reception@mediflow.test |
| Doctor | doctor@mediflow.test |
| Lab technician | lab@mediflow.test |
| Lab approver | approver@mediflow.test |
| Patient | patient@mediflow.test |
| Second patient | patient2@mediflow.test |

These public credentials are for assessment use only. Do not use them with real patient data.

## API and database

- Swagger UI: [http://localhost:4000/api/docs](http://localhost:4000/api/docs)
- OpenAPI JSON: [http://localhost:4000/api/openapi.json](http://localhost:4000/api/openapi.json)
- SQL schema: [backend/database/schema.sql](../backend/database/schema.sql)
- Entity relationships and design decisions: [Architecture](ARCHITECTURE.md)

Use `POST /api/auth/login` to obtain a JWT. In Swagger, select **Authorize** and supply the token to try protected endpoints.

## Automated tests

Use a dedicated, empty PostgreSQL database whose name ends in `_test`. The suite creates schema and fixtures, so never point it at the application database.

From `backend` on macOS or Linux:

```bash
TEST_DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/mediflow_test" npm test
```

On Windows PowerShell:

```powershell
$env:TEST_DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/mediflow_test"
npm test
```

Set `TEST_DATABASE_SSL=true` for a TLS-enabled test database and configure a trusted CA if needed. Recreate the disposable database before rerunning. The suite covers authentication, booking conflicts, ownership, report approval, payments and visit updates.

To check the frontend production build:

```bash
cd frontend
npm ci
npm run build
```

## Project structure

```text
frontend/src/       React screens, components and API client
backend/src/        Express routes, authentication and database access
backend/database/   SQL schema, fixtures and setup script
backend/tests/      Integration tests
docs/               Architecture and database setup guides
```

MediFlow is an assessment MVP. Use fictional data only. Real healthcare use requires a formal security, privacy and operational review.
