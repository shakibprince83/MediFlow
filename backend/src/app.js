import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { pool } from "./db.js";
import { routes } from "./routes.js";
import { openapi } from "./openapi.js";
export const origins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((v) => v.trim());
export function createApp(onChange) {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || origins.includes(origin)),
    }),
  );
  app.use(express.json({ limit: "32kb" }));
  app.use(
    "/api/auth",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 100,
      standardHeaders: "draft-7",
      legacyHeaders: false,
    }),
  );
  app.get("/api/health", async (req, res) => {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  });
  app.get("/api/openapi.json", (req, res) => res.json(openapi));
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openapi));
  app.use("/api", routes(onChange));
  app.use((req, res) => res.status(404).json({ error: "Endpoint not found." }));
  app.use((err, req, res, next) => {
    if (err.code === "23505")
      return res
        .status(409)
        .json({
          error: "A conflicting record already exists (slot, email or queue).",
        });
    if (["23503", "23514", "22P02", "22007"].includes(err.code))
      return res
        .status(400)
        .json({ error: "Invalid record or constraint violation." });
    const status = err.status || 500;
    if (status >= 500) console.error("API error:", err.code || err.message);
    res
      .status(status)
      .json({
        error: status >= 500 ? "Server error. Please try again." : err.message,
      });
  });
  return app;
}
