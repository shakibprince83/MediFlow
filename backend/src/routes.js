import express from "express";
import bcrypt from "bcryptjs";
import { pool, transaction } from "./db.js";
import { auth, tokenFor, requireRole, ApiError } from "./auth.js";
import {
  id,
  text,
  integer,
  visitDate,
  slotTime,
  row,
  audit,
  notifyPatient,
} from "./helpers.js";
import { workspace } from "./workspace.js";

export function routes(onChange = () => {}) {
  const r = express.Router();
  const run = (fn) => async (req, res) => {
    const result = await transaction((c) => fn(c, req));
    onChange();
    res.status(200).json(result ?? { ok: true });
  };
  const mustPatient = async (c, user, patientId) => {
    const p = await row(c, "SELECT * FROM mediflow.patients WHERE id=$1", [
      text(patientId, "Patient ID"),
    ]);
    if (user.role === "patient" && p.user_id !== user.id)
      throw new ApiError(403, "This is not your patient profile.");
    return p;
  };
  const assigned = async (c, u, a) => {
    if (u.role === "doctor") {
      const d = await row(
        c,
        "SELECT user_id FROM mediflow.doctors WHERE id=$1",
        [a.doctor_id],
      );
      if (d.user_id !== u.id)
        throw new ApiError(403, "Appointment belongs to another doctor.");
    }
    if (u.role === "patient") {
      const p = await row(
        c,
        "SELECT user_id FROM mediflow.patients WHERE id=$1",
        [a.patient_id],
      );
      if (p.user_id !== u.id)
        throw new ApiError(403, "Appointment belongs to another patient.");
    }
  };
  const checkSlot = async (c, doctor, date, time, except = null) => {
    if (doctor.availability !== "Available")
      throw new ApiError(409, "Doctor is unavailable.");
    await row(
      c,
      "SELECT 1 FROM mediflow.doctor_slots WHERE doctor_id=$1 AND slot_time=$2",
      [doctor.id, time],
      "This is not a valid doctor slot.",
    );
    const found = await c.query(
      "SELECT 1 FROM mediflow.appointments WHERE doctor_id=$1 AND visit_date=$2 AND slot_time=$3 AND status NOT IN ('Cancelled','No-show') AND ($4::text IS NULL OR id<>$4)",
      [doctor.id, date, time, except],
    );
    if (found.rowCount) throw new ApiError(409, "This slot is already booked.");
  };
  r.post(
    "/auth/register",
    run(async (c, { body: b }) => {
      const name = text(b.name, "Name"),
        email = text(b.email, "Email", 254).toLowerCase(),
        phone = text(b.phone, "Phone", 30),
        age = integer(b.age, "Age", 0, 120),
        password = typeof b.password === "string" ? b.password : "";
      if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        password.length < 8 ||
        Buffer.byteLength(password) > 72
      )
        throw new ApiError(
          400,
          "Enter a valid email and password (8–72 bytes).",
        );
      const u = { id: id("U"), name, email, role: "patient" };
      await c.query("INSERT INTO mediflow.users VALUES($1,$2,$3,$4,$5)", [
        u.id,
        email,
        await bcrypt.hash(password, 12),
        name,
        u.role,
      ]);
      await c.query(
        "INSERT INTO mediflow.patients(id,user_id,name,age,phone) VALUES($1,$2,$3,$4,$5)",
        [id("P"), u.id, name, age, phone],
      );
      await audit(c, u, "Patient account registered", u.id);
      return { token: tokenFor(u), user: u };
    }),
  );
  r.post("/auth/login", async (req, res) => {
    const email = text(req.body.email, "Email", 254).toLowerCase(),
      password = typeof req.body.password === "string" ? req.body.password : "";
    const u = (
      await pool.query("SELECT * FROM mediflow.users WHERE email=$1", [email])
    ).rows[0];
    if (!u || !(await bcrypt.compare(password, u.password_hash)))
      throw new ApiError(401, "Incorrect email or password.");
    const { password_hash, ...user } = u;
    res.json({ token: tokenFor(user), user });
  });
  r.use(auth);
  r.get("/auth/me", (req, res) => res.json(req.user));
  r.get("/workspace", async (req, res) => res.json(await workspace(req.user)));
  r.post(
    "/patients",
    run(async (c, { user: u, body: b }) => {
      requireRole(u, "admin", "receptionist");
      const p = id("P");
      const branch = await row(
        c,
        "SELECT id FROM mediflow.branches WHERE name=$1",
        [text(b.branch, "Branch")],
      );
      await c.query(
        "INSERT INTO mediflow.patients(id,name,age,phone,branch_id) VALUES($1,$2,$3,$4,$5)",
        [
          p,
          text(b.name, "Name"),
          integer(b.age, "Age", 0, 120),
          text(b.phone, "Phone", 30),
          branch.id,
        ],
      );
      await audit(c, u, "Patient registered", p);
      return { id: p };
    }),
  );
  r.post(
    "/appointments",
    run(async (c, { user: u, body: b }) => {
      requireRole(u, "patient", "receptionist", "admin");
      const p = await mustPatient(c, u, b.patientId),
        date = visitDate(b.date),
        time = slotTime(b.time);
      const doctor = await row(
        c,
        "SELECT * FROM mediflow.doctors WHERE id=$1 FOR UPDATE",
        [text(b.doctorId, "Doctor ID")],
      );
      await checkSlot(c, doctor, date, time);
      const serial = (
        await c.query(
          "SELECT coalesce(max(serial),0)+1 serial FROM mediflow.appointments WHERE doctor_id=$1 AND visit_date=$2",
          [doctor.id, date],
        )
      ).rows[0].serial;
      const a = id("A");
      await c.query(
        "INSERT INTO mediflow.appointments(id,patient_id,doctor_id,branch_id,visit_date,slot_time,serial) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [a, p.id, doctor.id, doctor.branch_id, date, time, serial],
      );
      await notifyPatient(
        c,
        p.id,
        "Appointment confirmed",
        "Your appointment was booked.",
        "/appointments",
      );
      await audit(c, u, "Appointment booked", a);
      return { id: a };
    }),
  );
  r.patch(
    "/appointments/:id/status",
    run(async (c, { user: u, params, body: b }) => {
      requireRole(u, "patient", "receptionist", "doctor", "admin");
      const initial = await row(
        c,
        "SELECT doctor_id FROM mediflow.appointments WHERE id=$1",
        [params.id],
      );
      await row(c, "SELECT id FROM mediflow.doctors WHERE id=$1 FOR UPDATE", [
        initial.doctor_id,
      ]);
      const a = await row(
        c,
        "SELECT * FROM mediflow.appointments WHERE id=$1 FOR UPDATE",
        [params.id],
      );
      await assigned(c, u, a);
      const allowed = {
        // An assigned doctor can begin a confirmed visit without reception check-in.
        Confirmed: u.role === "doctor"
          ? ["In consultation"]
          : ["Waiting", "Cancelled"],
        Waiting: ["In consultation", "Cancelled", "No-show"],
        "In consultation": ["Completed"],
      };
      if (!allowed[a.status]?.includes(b.status))
        throw new ApiError(409, "Invalid appointment status transition.");
      if (u.role === "patient" && b.status !== "Cancelled")
        throw new ApiError(403, "Patients may only cancel an appointment.");
      if (u.role === "doctor" && ["Waiting", "Cancelled"].includes(b.status))
        throw new ApiError(403, "Use reception to check in or cancel.");
      await c.query("UPDATE mediflow.appointments SET status=$1 WHERE id=$2", [
        b.status,
        a.id,
      ]);
      if (b.status === "Completed") {
        // Keep the profile aligned with the most recent completed visit.
        // The appointment supplies the branch and date, never the client.
        await c.query(
          `UPDATE mediflow.patients p
           SET last_visit=a.visit_date, branch_id=a.branch_id
           FROM mediflow.appointments a
           WHERE a.id=$1 AND p.id=a.patient_id
             AND (p.last_visit IS NULL OR p.last_visit <= a.visit_date)`,
          [a.id],
        );
      }
      await notifyPatient(
        c,
        a.patient_id,
        "Appointment updated",
        "Your appointment status is now " + b.status + ".",
        "/appointments",
      );
      await audit(c, u, "Appointment " + b.status, a.id);
    }),
  );
  r.patch(
    "/appointments/:id/reschedule",
    run(async (c, { user: u, params, body: b }) => {
      requireRole(u, "patient", "receptionist", "admin");
      const initial = await row(
        c,
        "SELECT doctor_id FROM mediflow.appointments WHERE id=$1",
        [params.id],
      );
      const doctor = await row(
        c,
        "SELECT * FROM mediflow.doctors WHERE id=$1 FOR UPDATE",
        [initial.doctor_id],
      );
      const a = await row(
        c,
        "SELECT *,visit_date::text date_string FROM mediflow.appointments WHERE id=$1 FOR UPDATE",
        [params.id],
      );
      await assigned(c, u, a);
      if (!["Confirmed", "Waiting"].includes(a.status))
        throw new ApiError(
          409,
          "Only upcoming appointments may be rescheduled.",
        );
      const date = b.date ? visitDate(b.date) : visitDate(a.date_string);
      const time = slotTime(b.time);
      await checkSlot(c, doctor, date, time, a.id);
      let serial = a.serial;
      if (date !== a.date_string)
        serial = (
          await c.query(
            "SELECT coalesce(max(serial),0)+1 serial FROM mediflow.appointments WHERE doctor_id=$1 AND visit_date=$2",
            [doctor.id, date],
          )
        ).rows[0].serial;
      await c.query(
        "UPDATE mediflow.appointments SET visit_date=$1,slot_time=$2,serial=$3,status='Confirmed' WHERE id=$4",
        [date, time, serial, a.id],
      );
      await notifyPatient(
        c,
        a.patient_id,
        "Appointment rescheduled",
        "Check your new appointment time.",
        "/appointments",
      );
      await audit(c, u, "Appointment rescheduled", a.id);
    }),
  );
  r.patch(
    "/doctors/:id/availability",
    run(async (c, { user: u, params, body: b }) => {
      requireRole(u, "admin", "doctor");
      const d = await row(
        c,
        "SELECT * FROM mediflow.doctors WHERE id=$1 FOR UPDATE",
        [params.id],
      );
      if (u.role === "doctor" && d.user_id !== u.id)
        throw new ApiError(403, "This is another doctor’s schedule.");
      if (!["Available", "On leave"].includes(b.availability))
        throw new ApiError(400, "Invalid availability.");
      await c.query("UPDATE mediflow.doctors SET availability=$1 WHERE id=$2", [
        b.availability,
        d.id,
      ]);
      if (b.availability === "On leave") {
        const { rows } = await c.query(
          "UPDATE mediflow.appointments SET status='Cancelled' WHERE doctor_id=$1 AND visit_date>=CURRENT_DATE AND status IN ('Confirmed','Waiting') RETURNING patient_id,id",
          [d.id],
        );
        for (const a of rows)
          await notifyPatient(
            c,
            a.patient_id,
            "Doctor unavailable",
            "Your appointment was cancelled. Please book another slot.",
            "/appointments",
          );
      }
      await audit(c, u, "Doctor availability updated", d.id);
    }),
  );
  r.patch(
    "/appointments/:id/notes",
    run(async (c, { user: u, params, body: b }) => {
      requireRole(u, "doctor");
      const a = await row(
        c,
        "SELECT * FROM mediflow.appointments WHERE id=$1 FOR UPDATE",
        [params.id],
      );
      await assigned(c, u, a);
      await c.query("UPDATE mediflow.appointments SET notes=$1 WHERE id=$2", [
        text(b.notes, "Notes", 4000),
        a.id,
      ]);
      await audit(c, u, "Consultation notes saved", a.id);
    }),
  );
  r.post(
    "/diagnostics",
    run(async (c, { user: u, body: b }) => {
      requireRole(u, "doctor");
      const a = await row(
        c,
        "SELECT * FROM mediflow.appointments WHERE id=$1",
        [text(b.appointmentId, "Appointment ID")],
      );
      await assigned(c, u, a);
      const test = await row(
        c,
        "SELECT id FROM mediflow.diagnostic_tests WHERE id=$1",
        [text(b.testId, "Test ID")],
      );
      const d = id("T");
      await c.query(
        "INSERT INTO mediflow.diagnostic_orders(id,patient_id,doctor_id,appointment_id,branch_id,test_id) VALUES($1,$2,$3,$4,$5,$6)",
        [d, a.patient_id, a.doctor_id, a.id, a.branch_id, test.id],
      );
      await audit(c, u, "Diagnostic requested", d);
      return { id: d };
    }),
  );
  r.patch(
    "/diagnostics/:id/status",
    run(async (c, { user: u, params, body: b }) => {
      requireRole(u, "lab", "approver");
      const d = await row(
        c,
        "SELECT * FROM mediflow.diagnostic_orders WHERE id=$1 FOR UPDATE",
        [params.id],
      );
      const next = {
        Requested: "Sample collected",
        "Sample collected": "Processing",
        Processing: "Pending approval",
        "Pending approval": "Approved",
      };
      if (next[d.status] !== b.status)
        throw new ApiError(409, "Invalid diagnostic state transition.");
      if (
        (b.status === "Approved" && u.role !== "approver") ||
        (b.status !== "Approved" && u.role !== "lab")
      )
        throw new ApiError(
          403,
          "This action requires the appropriate laboratory role.",
        );
      if (b.status === "Pending approval")
        await c.query(
          "INSERT INTO mediflow.medical_reports(order_id,result,submitted_by) VALUES($1,$2,$3)",
          [d.id, text(b.result, "Result", 5000), u.id],
        );
      if (b.status === "Approved") {
        await row(
          c,
          "UPDATE mediflow.medical_reports SET approved_by=$1,approved_at=now() WHERE order_id=$2 RETURNING order_id",
          [u.id, d.id],
        );
        await notifyPatient(
          c,
          d.patient_id,
          "Diagnostic report approved",
          "An approved report is available.",
          "/reports",
        );
      }
      await c.query(
        "UPDATE mediflow.diagnostic_orders SET status=$1 WHERE id=$2",
        [b.status, d.id],
      );
      await audit(c, u, "Diagnostic " + b.status, d.id);
    }),
  );
  r.post(
    "/invoices",
    run(async (c, { user: u, body: b }) => {
      requireRole(u, "admin", "receptionist");
      const p = await mustPatient(c, u, b.patientId),
        amount = integer(b.amount, "Charges", 1),
        discount = integer(b.discount, "Discount", 0, amount),
        i = id("INV");
      await c.query(
        "INSERT INTO mediflow.invoices(id,patient_id,service,amount,discount) VALUES($1,$2,$3,$4,$5)",
        [i, p.id, text(b.service, "Service"), amount, discount],
      );
      await audit(c, u, "Invoice created", i);
      return { id: i };
    }),
  );
  r.post(
    "/invoices/:id/payments",
    run(async (c, { user: u, params, body: b }) => {
      requireRole(u, "admin", "receptionist");
      const i = await row(
        c,
        "SELECT * FROM mediflow.invoices WHERE id=$1 FOR UPDATE",
        [params.id],
      );
      const paid = Number(
        (
          await c.query(
            "SELECT coalesce(sum(amount),0) paid FROM mediflow.payments WHERE invoice_id=$1",
            [i.id],
          )
        ).rows[0].paid,
      );
      const amount = integer(b.amount, "Payment", 1);
      if (amount > i.amount - i.discount - paid)
        throw new ApiError(409, "Payment exceeds outstanding balance.");
      await c.query(
        "INSERT INTO mediflow.payments(id,invoice_id,amount,recorded_by) VALUES($1,$2,$3,$4)",
        [id("PAY"), i.id, amount, u.id],
      );
      await audit(c, u, "Payment recorded", i.id);
    }),
  );
  r.patch(
    "/notifications/read-all",
    run(async (c, { user: u }) => {
      await c.query(
        "UPDATE mediflow.notifications SET read=true WHERE user_id=$1",
        [u.id],
      );
    }),
  );
  r.patch(
    "/notifications/:id/read",
    run(async (c, { user: u, params }) => {
      await row(
        c,
        "UPDATE mediflow.notifications SET read=true WHERE id=$1 AND user_id=$2 RETURNING id",
        [params.id, u.id],
      );
    }),
  );
  return r;
}
