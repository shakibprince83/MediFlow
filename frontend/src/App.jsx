import React, { useState, useEffect } from "react";
import {
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
  Navigate,
} from "react-router-dom";
import { Bell, Menu, X, ChevronRight, PanelsTopLeft } from "lucide-react";
import { Brand } from "./components/UI";
import { navigation } from "./data/navigation";
import * as demo from "./data/demo";
import { Home, Auth } from "./pages/Public";
import { Dashboard, PatientPortal, Gallery } from "./pages/Overview";
import {
  Doctors,
  Patients,
  Booking,
  Appointments,
  Queue,
  Schedule,
  Consultation,
} from "./pages/Operations";
import {
  Diagnostics,
  Approvals,
  Reports,
  Billing,
  Branches,
  Notifications,
  Audit,
} from "./pages/Administration";
const pages = {
  "/dashboard": Dashboard,
  "/patient": PatientPortal,
  "/ui": Gallery,
  "/doctors": Doctors,
  "/patients": Patients,
  "/book": Booking,
  "/appointments": Appointments,
  "/queue": Queue,
  "/schedule": Schedule,
  "/consultation": Consultation,
  "/diagnostics": Diagnostics,
  "/approvals": Approvals,
  "/reports": Reports,
  "/billing": Billing,
  "/branches": Branches,
  "/notifications": Notifications,
  "/audit": Audit,
};
const uid = () => crypto.randomUUID();
function Layout({ children, unread }) {
  const location = useLocation();
  const [open, O] = useState(false);
  useEffect(() => {
    O(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const active = navigation.find((n) => n.path === location.pathname);
  return (
    <div className="app-shell">
      {open && (
        <button
          className="overlay"
          aria-label="Close navigation"
          onClick={() => O(false)}
        />
      )}
      <aside className={"sidebar " + (open ? "open" : "")}>
        <div className="sidebar-brand">
          <Brand />
          <button
            className="icon-btn mobile-close"
            aria-label="Close menu"
            onClick={() => O(false)}
          >
            <X size={20} />
          </button>
        </div>
        <nav aria-label="Main navigation">
          {[...new Set(navigation.map((n) => n.group))].map((g) => (
            <div className="nav-group" key={g}>
              <span>{g}</span>
              {navigation
                .filter((n) => n.group === g)
                .map(({ path, name, icon: Icon }) => (
                  <NavLink
                    key={path}
                    to={path}
                    className={({ isActive }) =>
                      "side-link " + (isActive ? "active" : "")
                    }
                  >
                    <Icon size={18} />
                    <span>{name}</span>
                  </NavLink>
                ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="avatar">MF</span>
          <div>
            <strong>Demo workspace</strong>
            <small>Fictional data</small>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-btn menu-toggle"
              aria-label="Open menu"
              onClick={() => O(true)}
            >
              <Menu />
            </button>
            <span>Workspace</span>
            <ChevronRight size={15} />
            <strong>{active?.name || "Overview"}</strong>
          </div>
          <div className="top-actions">
            <Link to="/ui" className="btn secondary gallery-shortcut">
              <PanelsTopLeft size={16} /> UI gallery
            </Link>
            <Link
              className="icon-btn notification-link"
              to="/notifications"
              aria-label={unread + " unread notifications"}
            >
              <Bell size={21} />
              {unread > 0 && <i />}
            </Link>
            <Link to="/login" className="avatar" aria-label="Sign in demo">
              MF
            </Link>
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
export default function App() {
  const [data, setData] = useState(() => ({
    doctors: demo.doctors,
    patients: demo.patients,
    appointments: demo.appointments,
    diagnostics: demo.diagnostics,
    invoices: demo.invoices,
    notifications: demo.initialNotifications,
    audit: [
      {
        id: "initial",
        time: "28 Dec 2026 09:00",
        action: "Demo initialized",
        reference: "UI preview",
      },
    ],
  }));
  const [toast, ST] = useState("");
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => ST(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  const update = (key, fn, action, ref, notification) => {
    setData((d) => ({
      ...d,
      [key]: fn(d[key]),
      audit: [
        {
          id: uid(),
          time: new Date().toLocaleString(),
          action,
          reference: ref,
        },
        ...d.audit,
      ],
      ...(notification
        ? {
            notifications: [
              {
                id: uid(),
                title: notification,
                description: "A demo operation was completed.",
                time: "Just now",
                read: false,
                link: key === "diagnostics" ? "/reports" : "/appointments",
              },
              ...d.notifications,
            ],
          }
        : {}),
    }));
    ST(action + " (demo)");
  };
  const actions = {
    addPatient: (p) =>
      update(
        "patients",
        (rows) => [
          ...rows,
          { ...p, id: "P-" + uid().slice(0, 6), lastVisit: "—" },
        ],
        "Patient registered",
        p.name,
      ),
    book: (a) =>
      update(
        "appointments",
        (rows) => [
          ...rows,
          {
            ...a,
            id: "A-" + uid().slice(0, 6),
            status: "Confirmed",
            serial:
              Math.max(
                0,
                ...rows
                  .filter((r) => r.doctor === a.doctor && r.date === a.date)
                  .map((r) => r.serial),
              ) + 1,
          },
        ],
        "Appointment booked",
        a.patient,
        "Appointment confirmed",
      ),
    appointmentStatus: (id, status) =>
      update(
        "appointments",
        (rows) => rows.map((r) => (r.id === id ? { ...r, status } : r)),
        "Appointment " + status.toLowerCase(),
        id,
      ),
    updateAppointment: (id, patch) =>
      update(
        "appointments",
        (rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        "Appointment rescheduled",
        id,
        "Appointment schedule updated",
      ),
    toggleDoctor: (id) =>
      update(
        "doctors",
        (rows) =>
          rows.map((r) =>
            r.id === id
              ? {
                  ...r,
                  availability:
                    r.availability === "Available" ? "On leave" : "Available",
                }
              : r,
          ),
        "Doctor availability updated",
        id,
      ),
    saveNote: (id, notes) =>
      update(
        "appointments",
        (rows) => rows.map((r) => (r.id === id ? { ...r, notes } : r)),
        "Consultation note saved",
        id,
      ),
    addDiagnostic: (d) =>
      update(
        "diagnostics",
        (rows) => [
          ...rows,
          {
            ...d,
            id: "T-" + uid().slice(0, 6),
            status: "Requested",
            result: "",
            date: "28 Dec 2026",
          },
        ],
        "Diagnostic request created",
        d.patient,
      ),
    testStatus: (id, status, result) =>
      update(
        "diagnostics",
        (rows) =>
          rows.map((r) =>
            r.id === id
              ? { ...r, status, ...(result !== undefined ? { result } : {}) }
              : r,
          ),
        "Diagnostic " + status.toLowerCase(),
        id,
        status === "Approved" ? "Diagnostic report approved" : null,
      ),
    pay: (id, amount) =>
      update(
        "invoices",
        (rows) =>
          rows.map((r) =>
            r.id === id &&
            amount > 0 &&
            amount <= r.amount - r.discount - r.paid
              ? { ...r, paid: r.paid + amount }
              : r,
          ),
        "Payment recorded",
        id,
      ),
    addInvoice: (i) =>
      update(
        "invoices",
        (rows) => [...rows, { ...i, id: "INV-" + uid().slice(0, 6) }],
        "Invoice created",
        i.patient,
      ),
    read: (id) =>
      setData((d) => ({
        ...d,
        notifications: d.notifications.map((n) =>
          n.id === id ? { ...n, read: true } : n,
        ),
      })),
    readAll: () =>
      setData((d) => ({
        ...d,
        notifications: d.notifications.map((n) => ({ ...n, read: true })),
      })),
  };
  const unread = data.notifications.filter((n) => !n.read).length;
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Auth key="login" />} />
        <Route path="/register" element={<Auth register key="register" />} />
        {Object.entries(pages).map(([path, Page]) => (
          <Route
            key={path}
            path={path}
            element={
              <Layout unread={unread}>
                <Page data={data} actions={actions} />
              </Layout>
            }
          />
        ))}
        <Route path="*" element={<Navigate to="/ui" replace />} />
      </Routes>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
