import "dotenv/config";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createApp, origins } from "./app.js";
import { authenticate } from "./auth.js";
import { pool } from "./db.js";
const app = createApp(() => io.emit("workspace:changed"));
const server = createServer(app);
const io = new Server(server, { cors: { origin: origins } });
io.use(async (socket, next) => {
  try {
    socket.user = await authenticate(socket.handshake.auth?.token);
    next();
  } catch (e) {
    next(new Error("Unauthorized"));
  }
});
const port = Number(process.env.PORT || 4000);
try {
  await pool.query("SELECT 1");
  server.listen(port, () =>
    console.log("MediFlow API listening on port " + port),
  );
} catch (e) {
  console.error("Database connection failed:", e.message);
  process.exit(1);
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    io.close(() => {
      server.close();
      pool.end().finally(() => process.exit(0));
    });
  });
