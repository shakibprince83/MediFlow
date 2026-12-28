const auth = [{ bearerAuth: [] }];
const fields = (properties, required = Object.keys(properties)) => ({
  type: "object",
  properties,
  required,
});
const str = { type: "string" },
  num = { type: "integer" };
const endpoint = (summary, body, secured = true, params = false) => ({
  summary,
  security: secured ? auth : [],
  ...(params
    ? { parameters: [{ name: "id", in: "path", required: true, schema: str }] }
    : {}),
  ...(body
    ? {
        requestBody: {
          required: true,
          content: { "application/json": { schema: body } },
        },
      }
    : {}),
  responses: {
    200: { description: "Successful operation" },
    400: { description: "Invalid input" },
    401: { description: "Authentication required" },
    403: { description: "Access denied" },
    409: { description: "Conflict" },
  },
});
export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "MediFlow REST API",
    version: "1.0.0",
    description:
      "Fictional healthcare assessment. Use a seeded role account to sign in; auth returns bearer token.",
  },
  servers: [{ url: "/api" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  paths: {
    "/health": { get: endpoint("Check PostgreSQL", null, false) },
    "/auth/register": {
      post: endpoint(
        "Register patient",
        fields({
          name: str,
          email: str,
          phone: str,
          age: num,
          password: { ...str, format: "password" },
        }),
        false,
      ),
    },
    "/auth/login": {
      post: endpoint(
        "Login",
        fields({ email: str, password: { ...str, format: "password" } }),
        false,
      ),
    },
    "/auth/me": { get: endpoint("Current user") },
    "/workspace": {
      get: endpoint(
        "Role-scoped patients, doctors, branches, slots, appointments, diagnostics, invoices, notifications and audit logs",
      ),
    },
    "/patients": {
      post: endpoint(
        "Register patient profile (staff)",
        fields({ name: str, age: num, phone: str, branch: str }),
      ),
    },
    "/appointments": {
      post: endpoint(
        "Book an exclusive appointment slot",
        fields({
          patientId: str,
          doctorId: str,
          date: { ...str, format: "date" },
          time: { ...str, example: "09:00" },
        }),
      ),
    },
    "/appointments/{id}/status": {
      patch: endpoint(
        "Update appointment status",
        fields({
          status: {
            ...str,
            enum: [
              "Waiting",
              "In consultation",
              "Completed",
              "Cancelled",
              "No-show",
            ],
          },
        }),
        true,
        true,
      ),
    },
    "/appointments/{id}/reschedule": {
      patch: endpoint(
        "Reschedule appointment",
        fields({ date: { ...str, format: "date" }, time: str }, ["time"]),
        true,
        true,
      ),
    },
    "/appointments/{id}/notes": {
      patch: endpoint(
        "Save assigned consultation notes (doctor)",
        fields({ notes: str }),
        true,
        true,
      ),
    },
    "/doctors/{id}/availability": {
      patch: endpoint(
        "Set doctor availability",
        fields({ availability: { ...str, enum: ["Available", "On leave"] } }),
        true,
        true,
      ),
    },
    "/diagnostics": {
      post: endpoint(
        "Request diagnostic order (doctor)",
        fields({ appointmentId: str, testId: str }),
      ),
    },
    "/diagnostics/{id}/status": {
      patch: endpoint(
        "Advance diagnostic workflow",
        fields(
          {
            status: {
              ...str,
              enum: [
                "Sample collected",
                "Processing",
                "Pending approval",
                "Approved",
              ],
            },
            result: str,
          },
          ["status"],
        ),
        true,
        true,
      ),
    },
    "/invoices": {
      post: endpoint(
        "Create invoice (staff)",
        fields({ patientId: str, service: str, amount: num, discount: num }),
      ),
    },
    "/invoices/{id}/payments": {
      post: endpoint(
        "Record payment (staff)",
        fields({ amount: num }),
        true,
        true,
      ),
    },
    "/notifications/read-all": {
      patch: endpoint("Mark all own notifications read"),
    },
    "/notifications/{id}/read": {
      patch: endpoint("Mark own notification read", null, true, true),
    },
  },
};
