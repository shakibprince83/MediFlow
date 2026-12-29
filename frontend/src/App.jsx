import React, { useState, useEffect, useRef } from "react";
import {
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
  Navigate,
} from "react-router-dom";
import {
  Menu,
  X,
  ChevronRight,
  LogOut,
} from "lucide-react";
import { Brand } from "./components/UI";
import ThemeToggle from "./components/ThemeToggle";
import NotificationPopover from "./components/NotificationPopover";
import { navigation } from "./data/navigation";
import { request, socketURL } from "./services/api";
import { io } from "socket.io-client";
import { Home, Auth } from "./pages/Public";
import { Dashboard, PatientPortal } from "./pages/Overview";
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
const permissions = {
  admin: [
    "/dashboard",
    "/appointments",
    "/book",
    "/queue",
    "/patients",
    "/doctors",
    "/schedule",
    "/diagnostics",
    "/billing",
    "/branches",
    "/audit",
    "/notifications",
  ],
  receptionist: [
    "/dashboard",
    "/appointments",
    "/book",
    "/queue",
    "/patients",
    "/doctors",
    "/billing",
    "/branches",
    "/notifications",
  ],
  doctor: [
    "/appointments",
    "/queue",
    "/patients",
    "/doctors",
    "/schedule",
    "/consultation",
    "/reports",
    "/notifications",
  ],
  patient: [
    "/patient",
    "/appointments",
    "/book",
    "/queue",
    "/doctors",
    "/reports",
    "/billing",
    "/notifications",
  ],
  lab: ["/diagnostics", "/reports", "/notifications"],
  approver: ["/approvals", "/reports", "/notifications"],
};
const homeFor = (role) => permissions[role]?.[0] || "/login";
function Layout({ children, notifications, actions, busy, user, logout }) {
  const allowed = navigation.filter(
    (n) => n.path !== "/notifications" && permissions[user?.role]?.includes(n.path),
  );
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
          {[...new Set(allowed.map((n) => n.group))].map((g) => (
            <div className="nav-group" key={g}>
              <span>{g}</span>
              {allowed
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
            <strong>{user?.name || "MediFlow"}</strong>
            <small>{user?.role}</small>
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
            <ThemeToggle />
            <NotificationPopover notifications={notifications} actions={actions} busy={busy} />
            {user ? (
              <button
                className="icon-btn"
                onClick={logout}
                aria-label="Sign out"
              >
                <LogOut size={18} />
              </button>
            ) : (
              <Link to="/login" className="avatar" aria-label="Sign in">
                MF
              </Link>
            )}
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
export default function App() {
  const location = useLocation();
  const [token, setToken] = useState(
    () => sessionStorage.getItem("mediflow_token") || "",
  );
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [toast, ST] = useState("");
  const [busy, setBusy] = useState(false);
  const working = useRef(false),
    sequence = useRef(0);
  const logout = () => {
    sessionStorage.removeItem("mediflow_token");
    setToken("");
    setUser(null);
    setData(null);
    setError("");
  };
  const session = (result) => {
    sessionStorage.setItem("mediflow_token", result.token);
    setUser(result.user);
    setData(null);
    setToken(result.token);
    setError("");
  };
  const refresh = async (t = token) => {
    const seq = ++sequence.current;
    try {
      const fresh = await request("/workspace", { token: t });
      if (seq === sequence.current) {
        setData(fresh);
        setError("");
      }
      return true;
    } catch (e) {
      if (seq === sequence.current) {
        if (e.status === 401) logout();
        else setError(e.message);
      }
      return false;
    }
  };
  useEffect(() => {
    if (!token) return;
    let active = true;
    request("/auth/me", { token })
      .then((u) => {
        if (active) {
          setUser(u);
          refresh(token);
        }
      })
      .catch((e) => {
        if (active) {
          if (e.status === 401) logout();
          else setError(e.message);
        }
      });
    const socket = io(socketURL, { auth: { token }, reconnection: true });
    const invalidate = () => {
      if (active) refresh(token);
    };
    socket.on("connect", invalidate);
    socket.on("workspace:changed", invalidate);
    const interval = setInterval(invalidate, 15000);
    return () => {
      active = false;
      ++sequence.current;
      socket.disconnect();
      clearInterval(interval);
    };
  }, [token]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => ST(""), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  const mutate = async (path, method, body, label) => {
    if (working.current) return false;
    working.current = true;
    setBusy(true);
    try {
      await request(path, { token, method, body });
      await refresh(token);
      ST(label);
      return true;
    } catch (e) {
      if (e.status === 401) logout();
      ST(e.message);
      return false;
    } finally {
      working.current = false;
      setBusy(false);
    }
  };
  const actions = {
    addPatient: (p) => mutate("/patients", "POST", p, "Patient registered"),
    book: (a) => mutate("/appointments", "POST", a, "Appointment booked"),
    appointmentStatus: (id, status) =>
      mutate(
        "/appointments/" + id + "/status",
        "PATCH",
        { status },
        status === "Completed" ? "Visit completed" : "Appointment updated",
      ),
    updateAppointment: (id, p) =>
      mutate(
        "/appointments/" + id + "/reschedule",
        "PATCH",
        p,
        "Appointment rescheduled",
      ),
    toggleDoctor: (id, availability) =>
      mutate(
        "/doctors/" + id + "/availability",
        "PATCH",
        { availability },
        "Doctor availability updated",
      ),
    saveNote: (id, notes) =>
      mutate(
        "/appointments/" + id + "/notes",
        "PATCH",
        { notes },
        "Consultation notes saved",
      ),
    addDiagnostic: (d) =>
      mutate("/diagnostics", "POST", d, "Diagnostic request created"),
    testStatus: (id, status, result) =>
      mutate(
        "/diagnostics/" + id + "/status",
        "PATCH",
        { status, result },
        "Diagnostic updated",
      ),
    pay: (id, amount) =>
      mutate(
        "/invoices/" + id + "/payments",
        "POST",
        { amount },
        "Payment recorded",
      ),
    addInvoice: (i) => mutate("/invoices", "POST", i, "Invoice created"),
    read: (id) =>
      mutate(
        "/notifications/" + id + "/read",
        "PATCH",
        {},
        "Notification read",
      ),
    readAll: () =>
      mutate("/notifications/read-all", "PATCH", {}, "Notifications read"),
  };
  const liveData = data
    ? { ...data, user, role: user?.role, busy }
    : null;
  const pageElement = (path, Page) => {
    if (!token) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
    if (error && !liveData)
      return (
        <div className="panel" style={{ margin: 30 }}>
          <h1>Unable to connect</h1>
          <p>{error}</p>
          <button className="btn primary" onClick={() => refresh()}>
            Retry
          </button>{" "}
          <button className="btn secondary" onClick={logout}>
            Sign out
          </button>
        </div>
      );
    if (!user || !liveData)
      return (
        <div className="panel" style={{ margin: 30 }}>
          Loading MediFlow…
        </div>
      );
    if (!permissions[user.role]?.includes(path))
      return <Navigate to={homeFor(user.role)} replace />;
    return (
      <Layout
        notifications={liveData.notifications}
        actions={actions}
        busy={busy}
        user={user}
        logout={logout}
      >
        {error && <div className="error">{error}</div>}
        <Page key={user.id + path} data={liveData} actions={actions} />
      </Layout>
    );
  };
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={homeFor(user.role)} replace />
            ) : (
              <Auth key="login" onSession={session} />
            )
          }
        />
        <Route
          path="/register"
          element={
            user ? (
              <Navigate to={homeFor(user.role)} replace />
            ) : (
              <Auth register key="register" onSession={session} />
            )
          }
        />
        {Object.entries(pages).map(([path, Page]) => (
          <Route key={path} path={path} element={pageElement(path, Page)} />
        ))}
        <Route path="*" element={<Navigate to={user ? homeFor(user.role) : "/"} replace />} />
      </Routes>
      {busy && (
        <div className="toast" role="status">
          Saving…
        </div>
      )}
      {toast && !busy && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
