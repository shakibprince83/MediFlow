import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith("_test"))
  throw new Error(
    "Set TEST_DATABASE_URL to a dedicated empty PostgreSQL database ending in _test.",
  );
process.env.DATABASE_URL = url;
process.env.JWT_SECRET = "integration-test-only-secret-at-least-32-characters";
process.env.DATABASE_SSL = process.env.TEST_DATABASE_SSL || "false";
process.env.SEED_DEMO = "true";
let pool,
  server,
  base,
  tokens = {};
const password = "MediFlowDemo123!";
async function req(path, role, method = "GET", body) {
  const r = await fetch(base + "/api" + path, {
    method,
    headers: {
      ...(role ? { Authorization: "Bearer " + tokens[role] } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: r.status, body: await r.json() };
}
before(async () => {
  ({ pool } = await import("../src/db.js"));
  const existing = await pool.query(
    "SELECT to_regnamespace('mediflow') schema",
  );
  if (existing.rows[0].schema)
    throw new Error("Test database must be empty before running tests.");
  execFileSync(process.execPath, ["database/setup.js"], {
    env: process.env,
    stdio: "inherit",
  });
  const { createApp } = await import("../src/app.js");
  server = createApp().listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = "http://127.0.0.1:" + server.address().port;
  for (const role of [
    "admin",
    "patient",
    "patient2",
    "doctor",
    "reception",
    "lab",
    "approver",
  ]) {
    const r = await req("/auth/login", null, "POST", {
      email: role + "@mediflow.test",
      password,
    });
    assert.equal(r.status, 200);
    tokens[role] = r.body.token;
  }
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (pool) await pool.end();
});
test("health and real authentication", async () => {
  assert.equal((await req("/health")).status, 200);
  assert.equal((await req("/workspace")).status, 401);
  assert.equal(
    (
      await req("/auth/login", null, "POST", {
        email: "admin@mediflow.test",
        password: "not-correct",
      })
    ).status,
    401,
  );
});
test("patient registration is persisted and cannot choose admin role", async () => {
  const r = await req("/auth/register", null, "POST", {
    name: "Fictional New",
    email: "new@mediflow.test",
    age: 25,
    phone: "01700-999999",
    password,
    role: "admin",
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.role, "patient");
  const row = await pool.query(
    "SELECT role,password_hash FROM mediflow.users WHERE email=$1",
    ["new@mediflow.test"],
  );
  assert.equal(row.rows[0].role, "patient");
  assert.notEqual(row.rows[0].password_hash, password);
});
test("concurrent bookings allow exactly one exclusive slot", async () => {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [a, b] = await Promise.all([
    req("/appointments", "patient", "POST", {
      patientId: "P-1001",
      doctorId: "D-001",
      date,
      time: "09:00",
    }),
    req("/appointments", "patient2", "POST", {
      patientId: "P-1003",
      doctorId: "D-001",
      date,
      time: "09:00",
    }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(
    (
      await pool.query(
        "SELECT count(*)::int count FROM mediflow.appointments WHERE doctor_id='D-001' AND slot_time='09:00' AND visit_date=$1",
        [date],
      )
    ).rows[0].count,
    1,
  );
});
test("patient scope prevents other records and private reports", async () => {
  const p = (await req("/workspace", "patient")).body;
  assert.equal(p.patients.length, 1);
  assert.ok(p.appointments.every((a) => a.patientId === "P-1001"));
  assert.equal(p.diagnostics.length, 0);
  assert.ok(
    p.queue
      .filter((a) => !a.own)
      .every((a) => a.patient.startsWith("Patient #")),
  );
  assert.equal(
    (
      await req("/appointments/A-2403/status", "patient", "PATCH", {
        status: "Cancelled",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await req("/invoices", "patient", "POST", {
        patientId: "P-1001",
        amount: 100,
        discount: 0,
        service: "test",
      })
    ).status,
    403,
  );
});
test("laboratory sequence and approver separation", async () => {
  assert.equal(
    (
      await req("/diagnostics/T-3204/status", "lab", "PATCH", {
        status: "Approved",
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await req("/diagnostics/T-3201/status", "lab", "PATCH", {
        status: "Approved",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await req("/diagnostics/T-3201/status", "approver", "PATCH", {
        status: "Approved",
      })
    ).status,
    200,
  );
  const p = (await req("/workspace", "patient")).body;
  assert.ok(
    p.diagnostics.some(
      (d) => d.id === "T-3201" && d.status === "Approved" && d.result,
    ),
  );
  assert.ok(
    p.notifications.some((n) => n.title === "Diagnostic report approved"),
  );
});
test("payment transaction prevents concurrent overpayment", async () => {
  const results = await Promise.all([
    req("/invoices/INV-1002/payments", "reception", "POST", { amount: 500 }),
    req("/invoices/INV-1002/payments", "reception", "POST", { amount: 500 }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const w = (await req("/workspace", "reception")).body;
  assert.equal(w.invoices.find((i) => i.id === "INV-1002").paid, 1250);
  const admin = (await req("/workspace", "admin")).body;
  assert.ok(admin.audit.some((a) => a.action === "Payment recorded"));
});
test("queue transition and permission rules", async () => {
  assert.equal(
    (
      await req("/appointments/A-2402/status", "patient", "PATCH", {
        status: "In consultation",
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await req("/appointments/A-2402/status", "doctor", "PATCH", {
        status: "In consultation",
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await req("/appointments/A-2401/status", "doctor", "PATCH", {
        status: "Completed",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await req("/appointments/A-2402/status", "doctor", "PATCH", {
        status: "In consultation",
      })
    ).status,
    200,
  );
});
test("assigned doctor checkout updates the patient's last visit and branch", async () => {
  const denied = await req("/appointments/A-2404/status", "doctor", "PATCH", {
    status: "Completed",
  });
  assert.equal(denied.status, 403);

  const completed = await req("/appointments/A-2402/status", "doctor", "PATCH", {
    status: "Completed",
  });
  assert.equal(completed.status, 200);
  const { rows } = await pool.query(
    `SELECT p.branch_id = a.branch_id AS same_branch,
            p.last_visit = a.visit_date AS same_date, a.status
     FROM mediflow.appointments a
     JOIN mediflow.patients p ON p.id=a.patient_id WHERE a.id=$1`,
    ["A-2402"],
  );
  assert.equal(rows[0].status, "Completed");
  assert.equal(rows[0].same_branch, true);
  assert.equal(rows[0].same_date, true);
});
test("assigned doctor can start and check out a confirmed booking", async () => {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const booking = await req("/appointments", "patient", "POST", {
    patientId: "P-1001", doctorId: "D-001", date, time: "11:15",
  });
  assert.equal(booking.status, 200);
  const appointment = booking.body.id;
  const forbidden = await req("/appointments/" + appointment + "/status", "patient", "PATCH", {
    status: "In consultation",
  });
  assert.ok([403, 409].includes(forbidden.status));
  for (const status of ["In consultation", "Completed"]) {
    const result = await req("/appointments/" + appointment + "/status", "doctor", "PATCH", { status });
    assert.equal(result.status, 200);
  }
  const { rows } = await pool.query(
    `SELECT a.status, p.branch_id = a.branch_id AS same_branch,
            p.last_visit = a.visit_date AS same_date
     FROM mediflow.appointments a JOIN mediflow.patients p ON p.id=a.patient_id
     WHERE a.id=$1`,
    [appointment],
  );
  assert.equal(rows[0].status, "Completed");
  assert.equal(rows[0].same_branch, true);
  assert.equal(rows[0].same_date, true);
});
