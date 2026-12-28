import "dotenv/config";
import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { pool, transaction } from "../src/db.js";
export async function seed() {
  const f = JSON.parse(
    readFileSync(new URL("./fixtures.json", import.meta.url), "utf8"),
  );
  const hash = await bcrypt.hash("MediFlowDemo123!", 12);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  await transaction(async (c) => {
    const q = (sql, values) => c.query(sql, values);
    for (const branch of f.branches)
      await q(
        "INSERT INTO mediflow.branches VALUES($1,$2) ON CONFLICT DO NOTHING",
        [branch.toLowerCase(), branch],
      );
    const accounts = [
      ["admin", "Admin Demo", "admin"],
      ["reception", "Reception Demo", "receptionist"],
      ["doctor", "Dr. Amina Rahman", "doctor"],
      ["lab", "Lab Technician Demo", "lab"],
      ["approver", "Lab Approver Demo", "approver"],
      ["patient", "Nusrat Jahan", "patient"],
      ["patient2", "Maliha Islam", "patient"],
    ];
    for (const [id, name, role] of accounts)
      await q(
        "INSERT INTO mediflow.users(id,email,password_hash,name,role) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
        ["U-" + id, id + "@mediflow.test", hash, name, role],
      );
    for (const p of f.patients)
      await q(
        "INSERT INTO mediflow.patients VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING",
        [
          p.id,
          p.id === "P-1001"
            ? "U-patient"
            : p.id === "P-1003"
              ? "U-patient2"
              : null,
          p.name,
          p.age,
          p.phone,
          p.branch.toLowerCase(),
          day,
        ],
      );
    for (const d of f.doctors) {
      await q(
        "INSERT INTO mediflow.doctors VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING",
        [
          d.id,
          d.id === "D-001" ? "U-doctor" : null,
          d.name,
          d.specialty,
          d.branch.toLowerCase(),
          d.availability,
          d.fee,
          d.initials,
        ],
      );
      for (const t of f.schedules)
        await q(
          "INSERT INTO mediflow.doctor_slots VALUES($1,$2) ON CONFLICT DO NOTHING",
          [d.id, t],
        );
    }
    const pat = (n) => f.patients.find((p) => p.name === n).id,
      doc = (n) => f.doctors.find((d) => d.name === n).id;
    for (const a of f.appointments)
      await q(
        "INSERT INTO mediflow.appointments(id,patient_id,doctor_id,branch_id,visit_date,slot_time,status,serial) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING",
        [
          a.id,
          pat(a.patient),
          doc(a.doctor),
          a.branch.toLowerCase(),
          day,
          a.time,
          a.status,
          a.serial,
        ],
      );
    for (const [i, name] of [
      ...new Set(f.diagnostics.map((d) => d.test)),
    ].entries())
      await q(
        "INSERT INTO mediflow.diagnostic_tests VALUES($1,$2) ON CONFLICT DO NOTHING",
        ["TEST-" + (i + 1), name],
      );
    for (const d of f.diagnostics) {
      const test = (
        await q("SELECT id FROM mediflow.diagnostic_tests WHERE name=$1", [
          d.test,
        ])
      ).rows[0].id;
      const a = f.appointments.find((a) => a.patient === d.patient);
      await q(
        "INSERT INTO mediflow.diagnostic_orders(id,patient_id,doctor_id,appointment_id,branch_id,test_id,status) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING",
        [
          d.id,
          pat(d.patient),
          a ? doc(a.doctor) : null,
          a?.id || null,
          d.branch.toLowerCase(),
          test,
          d.status,
        ],
      );
      if (d.result)
        await q(
          "INSERT INTO mediflow.medical_reports VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
          [
            d.id,
            d.result,
            "U-lab",
            d.status === "Approved" ? "U-approver" : null,
            d.status === "Approved" ? new Date() : null,
          ],
        );
    }
    for (const i of f.invoices) {
      await q(
        "INSERT INTO mediflow.invoices(id,patient_id,service,amount,discount) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
        [i.id, pat(i.patient), i.service, i.amount, i.discount],
      );
      if (i.paid)
        await q(
          "INSERT INTO mediflow.payments(id,invoice_id,amount,recorded_by) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
          ["PAY-" + i.id, i.id, i.paid, "U-reception"],
        );
    }
    await q(
      "INSERT INTO mediflow.notifications(id,user_id,title,description,link) VALUES('N-initial','U-patient','Appointment confirmed','Your fictional appointment is confirmed.','/appointments') ON CONFLICT DO NOTHING",
    );
  });
}
try {
  await pool.query(
    readFileSync(new URL("./schema.sql", import.meta.url), "utf8"),
  );
  if (process.env.SEED_DEMO === "true") {
    await seed();
    console.log("Schema ready; fictional demo accounts seeded.");
  } else console.log("Schema ready (no demo accounts seeded).");
} catch (e) {
  console.error("Database setup failed:", e.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
