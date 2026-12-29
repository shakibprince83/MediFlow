# MediFlow
A multi-branch healthcare and diagnostic center management application built for a fictional job assessment.

## Stack
React / Vite / raw CSS, Express / Node.js, PostgreSQL (Supabase) with parameterized SQL via `pg`, JWT + bcrypt, Socket.IO. No ORM, Tailwind, Docker or microservices.

See the [Technical Documentation](docs/TECHNICAL_DOCUMENTATION.md) for features, the technology stack and local setup.

## Run locally
Node.js 20.19+ (22+ recommended). Create a PostgreSQL project in Supabase and follow **[the full Supabase setup guide](docs/SUPABASE_SETUP.md)**. Use the session pooler URI.

```bash
cd backend
npm ci
cp .env.example .env
# Edit .env with DATABASE_URL, DATABASE_SSL=true, JWT_SECRET and CLIENT_ORIGIN.
# Set SEED_DEMO=true only for a fresh fictional assessment database.
npm run db:setup
npm run dev
```

In another terminal:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Open the URL printed by Vite (normally http://localhost:5173). Sign in to use connected pages. Use the sun or moon button to switch themes. Your preference is saved in your browser.

API docs: http://localhost:4000/api/docs  
Database health: http://localhost:4000/api/health

## Fictional demo credentials
Run setup with `SEED_DEMO=true` on a new assessment database. All demo accounts use password `MediFlowDemo123!`.

| Role | Email |
|---|---|
| Admin | admin@mediflow.test |
| Receptionist | reception@mediflow.test |
| Doctor | doctor@mediflow.test |
| Lab technician | lab@mediflow.test |
| Lab approver | approver@mediflow.test |
| Patient | patient@mediflow.test |
| Second patient | patient2@mediflow.test |

These are public demo credentials. **Never use them or any real patient information in a production installation.** Turn off demo seeding after setup. Demo doctor and branch records are seeded deliberately; public registration is patient-only.

## Engineering
- Database constraints and row locks serialize bookings and financial payments. Duplicate active slots are rejected with HTTP 409. Multi-step writes use a SQL transaction.
- Protected endpoints enforce role and resource ownership. Patient reports appear only after approval. Queue entries for other patients are anonymized.
- Socket.IO sends only an authenticated invalidation event, not sensitive information; clients re-fetch role-scoped state on reconnect and every 15 seconds as fallback.
- Medical records are in a private `mediflow` schema, not the Supabase public Data API. The browser connects to Express only.
- Important operations write audit events in the same transaction.
- The workspace endpoint batches role-scoped data for the small assessment dataset. Production should paginate individual resource endpoints, add distributed job delivery, explicit branch access, HTTP-specific limits and security/compliance review.

## Tests
Use a dedicated **empty** PostgreSQL database with a name ending in `_test`. Do not run against any shared or production database. The suite creates schema and fixtures in that database.

```bash
cd backend
TEST_DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/mediflow_test npm test
```

On Windows PowerShell:
```powershell
$env:TEST_DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/mediflow_test"
npm test
```

Set `TEST_DATABASE_SSL=true` if using a TLS-enabled test DB. Recreate the disposable test database before rerunning. The suite validates auth, persistence, simultaneous booking, ownership, report approval, transaction-safe payments and queue constraints.

Frontend production build: `cd frontend && npm ci && npm run build`.

## Repository
- `frontend/src/pages`: React screens; `services/api.js`: REST client; `App.jsx`: session, protected navigation and realtime refresh.
- `backend/src`: Express app, authentication, API routes, PostgreSQL pool and role-scoped workspace.
- `backend/database/schema.sql`: schema and constraints; `setup.js`: idempotent schema/opt-in fictional fixtures.
- `backend/tests`: integration tests.
- [Architecture, business decisions and ERD](docs/ARCHITECTURE.md).

## Limitations
Assessment MVP only. Doctors and branches have predefined seeded profiles and recurring slots; availability can be switched and affected bookings are cancelled and notified. The application supports in-app notifications, not external messaging; direct payments are recorded manually, not processed by a gateway; refunds, reminders, branch-specific staffing, account recovery, and deployment hardening remain future work. Reports are text-based fictional results. A separately configured Supabase project and hosting are required.
