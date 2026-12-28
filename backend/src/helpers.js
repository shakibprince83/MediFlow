import { randomUUID } from "node:crypto";
import { ApiError } from "./auth.js";
export const id = (prefix) => prefix + "-" + randomUUID();
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export function text(v, label, max = 200) {
  if (typeof v !== "string" || !v.trim() || v.trim().length > max)
    throw new ApiError(
      400,
      label + " is required (max " + max + " characters).",
    );
  return v.trim();
}
export function integer(v, label, min = 0, max = 100000000) {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max)
    throw new ApiError(
      400,
      label + " must be an integer between " + min + " and " + max + ".",
    );
  return v;
}
export function visitDate(v) {
  if (
    typeof v !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
    Number.isNaN(Date.parse(v)) ||
    new Date(v).toISOString().slice(0, 10) !== v ||
    v < today()
  )
    throw new ApiError(400, "Select a valid appointment date today or later.");
  return v;
}
export function slotTime(v) {
  if (typeof v !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v))
    throw new ApiError(400, "Select a valid time slot.");
  return v;
}
export async function row(c, sql, p = [], message = "Record not found.") {
  const r = (await c.query(sql, p)).rows[0];
  if (!r) throw new ApiError(404, message);
  return r;
}
export async function audit(c, user, action, reference) {
  await c.query(
    "INSERT INTO mediflow.audit_logs(id,actor_id,action,reference) VALUES($1,$2,$3,$4)",
    [id("AUD"), user.id, action, reference],
  );
}
export async function notifyPatient(c, patient, title, description, link) {
  await c.query(
    "INSERT INTO mediflow.notifications(id,user_id,title,description,link) SELECT $1,user_id,$3,$4,$5 FROM mediflow.patients WHERE id=$2 AND user_id IS NOT NULL",
    [id("N"), patient, title, description, link],
  );
}
