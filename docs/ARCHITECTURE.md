# MediFlow — business and architecture

## Business priorities
Booking conflicts and unclear queues have direct patient impact. Prioritize exclusive appointment booking, transparent queue progress, diagnostic status transitions, controlled report approval and patient ownership. Keep finance recording and branch reporting simple, without a payment gateway.

## Architecture
React front end -> Express REST API and authenticated Socket.IO invalidation -> PostgreSQL via pg connection pool. One backend process and one centralized database simplify the assessment. Frontend sees only role-scoped data; no database credentials. The design gallery is isolated.

## ERD
```mermaid
erDiagram
 USERS ||--o| PATIENTS : owns
 USERS ||--o| DOCTORS : owns
 BRANCHES ||--o{ DOCTORS : hosts
 BRANCHES ||--o{ PATIENTS : registers
 DOCTORS ||--o{ DOCTOR_SLOTS : defines
 DOCTORS ||--o{ APPOINTMENTS : receives
 PATIENTS ||--o{ APPOINTMENTS : books
 BRANCHES ||--o{ APPOINTMENTS : serves
 APPOINTMENTS ||--o{ DIAGNOSTIC_ORDERS : requests
 DIAGNOSTIC_TESTS ||--o{ DIAGNOSTIC_ORDERS : defines
 DIAGNOSTIC_ORDERS ||--o| MEDICAL_REPORTS : produces
 PATIENTS ||--o{ INVOICES : receives
 INVOICES ||--o{ PAYMENTS : records
 USERS ||--o{ NOTIFICATIONS : receives
 USERS ||--o{ AUDIT_LOGS : generates
```

Queue state and serial are on the appointment row. Reports and payments are separate tables. Consult SQL schema for authoritative constraints and additional foreign keys.

## Decisions and assumptions
Recurring doctor times apply to each selected date; marking a doctor unavailable cancels future open appointments and adds in-app notifications. Patients book exclusive slots; the server reserves serials under a doctor row lock. A partial unique index enforces exclusive active slots; a second enforces one consultation per doctor. Payments lock invoice rows before checking remaining balances. A technician submits results; a separate approver releases them. Doctors access their own appointments, patients and approved test results; patients see only own, approved reports. Staff share branch access in this MVP. Admin and reception see operational metadata but not report contents.

JWT bearer tokens expire after eight hours. Passwords are bcrypt-hashed. HTTP CORS, Helmet headers, rate-limited auth, SQL parameterization, bounds checks, transaction rollbacks and audit logs protect core workflows. Socket messages contain no record data. Credentials remain on the server.

Trade-offs: workspace snapshots minimize endpoints for a small dataset but do not scale to large record counts; use pagination and scoped subscriptions in production. A single API instance and in-app notifications avoid infrastructure complexity; outbox/jobs and horizontal scaling are future enhancements. This is not a clinical, privacy compliance, or production security certification; only fictional data should be used.
