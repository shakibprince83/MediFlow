# MediFlow
Healthcare and diagnostic center management system — frontend UI milestone.

## UI preview
Requires Node.js 20.19+ (22+ recommended) and npm.

```bash
cd frontend
npm ci
npm run dev
```

Open the URL printed by Vite and navigate to **/#/ui** (UI gallery). Click any page name to see the design. The gallery is also accessible from the public navigation and dashboard header. The application uses hash routing so the routes work on static hosting without special rewrite rules.

```bash
npm run build
npm run preview
```

## Design and structure
React, JavaScript, Vite, React Router, Lucide icons and raw CSS. No Tailwind or CSS framework. Reusable UI components, grouped page modules and centralized fictional demo data keep the codebase small.

The preview includes public landing/login/registration, dashboard, patient portal, doctors, appointments and booking, patient directory, queue, schedule, consultation, diagnostics, approvals, medical reports, billing, branches, notifications, audit logs and a UI gallery.

## Current milestone
UI-only prototype. All records are fictional. Interactions use in-memory React state; refreshing restores sample data. Authentication is simulated, role selection is a preview convenience, and the gallery intentionally exposes all designs. Real authentication, authorization, PostgreSQL, Express API, persistent data, server-side validation, audit logging and Socket.IO synchronization are not implemented yet. Do not use this prototype with real patient information.

Next milestone: integrate the backend and database, replace demo actions with API requests and enforce permissions on the server.
