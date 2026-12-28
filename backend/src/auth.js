import jwt from "jsonwebtoken";
import { pool } from "./db.js";
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32 || secret.startsWith("replace-with"))
  throw new Error(
    "Set JWT_SECRET to a random value of at least 32 characters.",
  );
export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function requireRole(user, ...roles) {
  if (!roles.includes(user.role))
    throw new ApiError(403, "You do not have permission for this action.");
}
export function tokenFor(user) {
  return jwt.sign({ sub: user.id }, secret, {
    expiresIn: "8h",
    algorithm: "HS256",
  });
}
export async function authenticate(token) {
  try {
    const { sub } = jwt.verify(token, secret, { algorithms: ["HS256"] });
    const { rows } = await pool.query(
      "SELECT id,name,email,role FROM mediflow.users WHERE id=$1",
      [sub],
    );
    if (!rows[0]) throw Error();
    return rows[0];
  } catch {
    throw new ApiError(401, "Please sign in again.");
  }
}
export async function auth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer "))
      throw new ApiError(401, "Sign in required.");
    req.user = await authenticate(header.slice(7));
    next();
  } catch (e) {
    next(e);
  }
}
