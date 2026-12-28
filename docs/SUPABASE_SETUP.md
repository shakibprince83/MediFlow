# Supabase PostgreSQL setup — MediFlow

## 1. Create a Supabase project
1. Sign in at https://supabase.com/dashboard.
2. Select your organization, create a new project named `MediFlow`, choose a nearby supported region and a strong **database** password. Keep it private.
3. Wait for the project to finish provisioning. No Supabase API key is required for this backend.

## 2. Copy PostgreSQL connection details
Open **Connect** in the project dashboard and select **Session pooler**, port 5432.
Copy the URI. It has the form below; use your actual dashboard values, not this example.

```
postgresql://postgres.PROJECT_REF:DB_PASSWORD@POOLER_HOST:5432/postgres
```

Replace the password placeholder with your database password; URL-encode the password if it contains special characters. Direct database connections may require IPv6; session pooling supports IPv4 networks. Do not use the transaction pooler or Supabase REST API keys for this setup. See https://supabase.com/docs/guides/database/connecting-to-postgres.

## 3. Edit backend environment variables
Clone the repository and enter `backend`. Run `npm ci`, then copy the example.

PowerShell:
```powershell
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

macOS/Linux:
```bash
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste your session pooler URI and generated secret into `backend/.env`:

```dotenv
PORT=4000
DATABASE_URL=postgresql://postgres.PROJECT_REF:URL_ENCODED_PASSWORD@POOLER_HOST:5432/postgres
DATABASE_SSL=true
JWT_SECRET=YOUR_GENERATED_SECRET
CLIENT_ORIGIN=http://localhost:5173
SEED_DEMO=true
```

TLS certificate verification is enabled. If the connection fails certificate verification, download the trusted certificate from Supabase **Database Settings** and configure `DATABASE_SSL_CA_FILE=./supabase-ca.crt` (or use `DATABASE_SSL_CA` as PEM text in hosting environment variables). Don't disable verification for a remote database. See https://supabase.com/docs/guides/database/psql. Never commit .env, connection URI, or JWT secret. The frontend must not have a database password or service role key.

## 4. Create schema and seed fictional data
Run from backend:
```bash
npm run db:setup
```

This applies `database/schema.sql` and hashes fictional account passwords using bcrypt. It creates tables under the private schema `mediflow`. Do not expose this schema in Supabase Data API settings. Optionally, inspect the schema in Supabase SQL Editor:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'mediflow'
ORDER BY table_name;
```

For a demo only, confirm the expected account and branch counts:
```sql
SELECT role, count(*) FROM mediflow.users GROUP BY role;
SELECT name FROM mediflow.branches ORDER BY name;
```

After the first setup, change `SEED_DEMO=false`. Re-running setup will not reset demo passwords or delete records. The schema file is initial setup, not a general migration engine.

## 5. Launch API and frontend
Terminal 1:
```bash
cd backend
npm run dev
```
Check http://localhost:4000/api/health (should return database connected).

Terminal 2 from repo root:
```bash
cd frontend
npm ci
```

Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`). Set:
```dotenv
VITE_API_URL=http://localhost:4000/api
```

Then run `npm run dev` and open the printed URL, normally http://localhost:5173. Sign in using credentials in the README. The UI gallery uses local fictional records only.

## 6. Review and troubleshoot
- `password authentication failed`: check database password (not dashboard password), project ref and URL encoding.
- `ENETUNREACH`: choose Session pooler, not direct IPv6 connection.
- TLS error: configure the correct trusted Supabase CA; retain TLS verification.
- Missing schema/table: run setup from backend with the correct environment.
- CORS/network error: match `CLIENT_ORIGIN` exactly with the frontend URL and restart API.
- If another process occupies port 4000, update both `PORT` and `VITE_API_URL`.
- If Vite uses another port, update `CLIENT_ORIGIN`.

## 7. Hosting (not performed by this repository)
Create an Express web service (e.g. Render) using root `backend`, build `npm ci`, start `npm start`. Configure database and JWT secrets in host environment settings, set `SEED_DEMO=false`, and use its assigned PORT. Create a frontend static deployment (e.g. Vercel) with root `frontend`, build `npm run build`, output `dist`. Set `VITE_API_URL=https://YOUR-API-HOST/api` and the API's `CLIENT_ORIGIN` to the actual frontend HTTPS origin. Rebuild frontend after environment changes. Hash routes require no special rewrite.
