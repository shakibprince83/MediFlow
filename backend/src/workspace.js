import { pool } from "./db.js";
export async function workspace(user) {
  const role = user.role,
    staff = ["admin", "receptionist"].includes(role),
    doc = role === "doctor",
    patient = role === "patient",
    lab = ["lab", "approver"].includes(role);
  const q = async (s, p = []) => (await pool.query(s, p)).rows;
  const [branches, doctors, slots, bookedSlots, tests, notifications] =
    await Promise.all([
      q("SELECT id,name FROM mediflow.branches ORDER BY name"),
      q(
        "SELECT d.id,d.name,d.specialty,b.name branch,d.availability,d.fee,d.initials FROM mediflow.doctors d JOIN mediflow.branches b ON b.id=d.branch_id ORDER BY d.name",
      ),
      q(
        "SELECT doctor_id \"doctorId\",to_char(slot_time,'HH24:MI') time FROM mediflow.doctor_slots ORDER BY slot_time",
      ),
      q(
        "SELECT doctor_id \"doctorId\",visit_date::text date,to_char(slot_time,'HH24:MI') time FROM mediflow.appointments WHERE visit_date>=CURRENT_DATE AND status NOT IN ('Cancelled','No-show')",
      ),
      q("SELECT id,name FROM mediflow.diagnostic_tests ORDER BY name"),
      q(
        "SELECT id,title,description,link,read,created_at::text time FROM mediflow.notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100",
        [user.id],
      ),
    ]);
  const patientFilter = staff
    ? "TRUE"
    : patient
      ? "p.user_id=$1"
      : doc
        ? "EXISTS(SELECT 1 FROM mediflow.appointments a JOIN mediflow.doctors d ON d.id=a.doctor_id WHERE a.patient_id=p.id AND d.user_id=$1)"
        : "FALSE";
  const patients = await q(
    "SELECT p.id,p.name,p.age,p.phone,b.name branch,COALESCE(p.last_visit::text,'—') \"lastVisit\" FROM mediflow.patients p LEFT JOIN mediflow.branches b ON b.id=p.branch_id WHERE " +
      patientFilter +
      " ORDER BY p.name",
    patient || doc ? [user.id] : [],
  );
  const aFilter = staff
    ? "TRUE"
    : patient
      ? "p.user_id=$1"
      : doc
        ? "d.user_id=$1"
        : "FALSE";
  const appointments = await q(
    `SELECT a.id,a.patient_id "patientId",a.doctor_id "doctorId",p.name patient,d.name doctor,b.name branch,a.visit_date::text date,to_char(a.slot_time,'HH24:MI') time,a.status,a.serial,${doc ? "a.notes" : "''"} notes FROM mediflow.appointments a JOIN mediflow.patients p ON p.id=a.patient_id JOIN mediflow.doctors d ON d.id=a.doctor_id JOIN mediflow.branches b ON b.id=a.branch_id WHERE ${aFilter} ORDER BY a.visit_date,a.serial`,
    patient || doc ? [user.id] : [],
  );
  const queue = patient
    ? await q(
        `SELECT CASE WHEN p.user_id=$1 THEN a.id ELSE 'Q-'||a.visit_date::text||'-'||a.doctor_id||'-'||a.serial END id,CASE WHEN p.user_id=$1 THEN p.name ELSE 'Patient #'||a.serial END patient,d.name doctor,a.doctor_id "doctorId",a.visit_date::text date,to_char(a.slot_time,'HH24:MI') time,a.status,a.serial,(p.user_id=$1) own
 FROM mediflow.appointments a JOIN mediflow.patients p ON p.id=a.patient_id JOIN mediflow.doctors d ON d.id=a.doctor_id
 WHERE a.status IN ('Waiting','In consultation','Completed','No-show') AND EXISTS (SELECT 1 FROM mediflow.appointments own JOIN mediflow.patients op ON op.id=own.patient_id WHERE op.user_id=$1 AND own.doctor_id=a.doctor_id AND own.visit_date=a.visit_date AND own.status NOT IN ('Cancelled','No-show')) ORDER BY a.serial`,
        [user.id],
      )
    : appointments;
  const dFilter =
    staff || lab
      ? "TRUE"
      : patient
        ? "p.user_id=$1 AND o.status='Approved'"
        : doc
          ? "d.user_id=$1"
          : "FALSE";
  const resultExpr =
    patient || doc || lab
      ? "CASE WHEN o.status='Approved' OR " +
        (lab ? "TRUE" : "FALSE") +
        " THEN coalesce(r.result,'') ELSE '' END"
      : "''";
  const diagnostics = await q(
    `SELECT o.id,o.patient_id "patientId",p.name patient,t.name test,b.name branch,o.requested_at::date::text date,o.status,${resultExpr} result FROM mediflow.diagnostic_orders o JOIN mediflow.patients p ON p.id=o.patient_id JOIN mediflow.diagnostic_tests t ON t.id=o.test_id JOIN mediflow.branches b ON b.id=o.branch_id LEFT JOIN mediflow.doctors d ON d.id=o.doctor_id LEFT JOIN mediflow.medical_reports r ON r.order_id=o.id WHERE ${dFilter} ORDER BY o.requested_at DESC`,
    patient || doc ? [user.id] : [],
  );
  const iFilter = staff ? "TRUE" : patient ? "p.user_id=$1" : "FALSE";
  const invoices = await q(
    `SELECT i.id,i.patient_id "patientId",p.name patient,i.service,i.amount,i.discount,COALESCE((SELECT SUM(amount) FROM mediflow.payments pay WHERE pay.invoice_id=i.id),0)::int paid FROM mediflow.invoices i JOIN mediflow.patients p ON p.id=i.patient_id WHERE ${iFilter} ORDER BY i.created_at DESC`,
    patient ? [user.id] : [],
  );
  const audit =
    role === "admin"
      ? await q(
          "SELECT a.id,a.created_at::text time,a.action,a.reference,coalesce(u.name,'System') actor FROM mediflow.audit_logs a LEFT JOIN mediflow.users u ON u.id=a.actor_id ORDER BY a.created_at DESC LIMIT 200",
        )
      : [];
  const ownDoctor = doc
    ? (
        await q("SELECT id FROM mediflow.doctors WHERE user_id=$1", [user.id])
      )[0]?.id
    : null;
  return {
    branches,
    doctors,
    slots,
    bookedSlots,
    tests,
    patients,
    appointments,
    queue,
    diagnostics,
    invoices,
    notifications,
    audit,
    ownDoctor,
  };
}
