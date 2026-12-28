import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  CalendarDays,
  Clock,
  FlaskConical,
  CreditCard,
  ArrowUpRight,
  Activity,
  CheckCircle2,
  Stethoscope,
  FileText,
  Search,
  ArrowRight,
} from "lucide-react";
import {
  PageTitle,
  Panel,
  Stat,
  DataTable,
  Badge,
  LinkButton,
  MiniLink,
  Money,
  Person,
  SearchBox,
} from "../components/UI";
import { navigation, publicPages } from "../data/navigation";
export function Dashboard({ data }) {
  const { appointments, patients, diagnostics, invoices } = data;
  return (
    <>
      <PageTitle
        title="Dashboard"
        subtitle="Daily activity across your healthcare centers."
      >
        <LinkButton to="/book">New appointment</LinkButton>
      </PageTitle>
      <section className="welcome medical-pattern">
        <div>
          <span className="eyebrow">
            <Activity size={15} /> Operations overview
          </span>
          <h2>Good day, MediFlow team.</h2>
          <p>Here's what's happening across your branches today.</p>
        </div>
        <div className="date-card">
          <CalendarDays size={22} />
          <strong>
            {new Date().toLocaleDateString("en-GB", {
              timeZone: "Asia/Dhaka",
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </strong>
          <small>Bangladesh time</small>
        </div>
      </section>
      <div className="stats-grid">
        <Stat
          icon={Users}
          label="Registered patients"
          value={patients.length}
          detail="Across all branches"
        />
        <Stat
          icon={CalendarDays}
          label="Appointments"
          value={appointments.length}
          detail="Current records"
          tone="blue"
        />
        <Stat
          icon={Clock}
          label="Waiting patients"
          value={appointments.filter((a) => a.status === "Waiting").length}
          detail="In the active queue"
          tone="amber"
        />
        <Stat
          icon={CreditCard}
          label="Payments received"
          value={
            "৳" + invoices.reduce((s, i) => s + i.paid, 0).toLocaleString()
          }
          detail="Collected payments"
          tone="green"
        />
      </div>
      <div className="dashboard-grid">
        <Panel title="Appointments by branch" subtitle="Current bookings">
          <div className="bar-chart">
            {data.branches
              .map((branch) => branch.name)
              .map((b) => {
                const n = appointments.filter((a) => a.branch === b).length;
                return (
                  <div className="bar-row" key={b}>
                    <span>{b}</span>
                    <div className="bar-track">
                      <i
                        style={{
                          width:
                            (n / Math.max(appointments.length, 1)) * 100 + "%",
                        }}
                      />
                    </div>
                    <strong>{n}</strong>
                  </div>
                );
              })}
          </div>
          <MiniLink to="/branches">View branches</MiniLink>
        </Panel>
        <Panel title="Diagnostic worklist" subtitle="Tests by status">
          <div className="worklist">
            {["Requested", "Processing", "Pending approval", "Approved"].map(
              (s) => (
                <div key={s}>
                  <Badge value={s} />
                  <strong>
                    {diagnostics.filter((d) => d.status === s).length}
                  </strong>
                </div>
              ),
            )}
          </div>
          {data.role !== "receptionist" && (
            <MiniLink to="/diagnostics">Manage diagnostics</MiniLink>
          )}
        </Panel>
      </div>
      <Panel
        title="Recent appointments"
        subtitle="Latest patient bookings"
        action={<MiniLink to="/appointments">View all</MiniLink>}
      >
        <DataTable
          columns={["Patient", "Doctor", "Branch", "Time", "Status"]}
          rows={appointments.slice(0, 5)}
          renderRow={(a) => (
            <>
              <td>
                <Person name={a.patient} sub={a.id} />
              </td>
              <td>{a.doctor}</td>
              <td>{a.branch}</td>
              <td>{a.time}</td>
              <td>
                <Badge value={a.status} />
              </td>
            </>
          )}
        />
      </Panel>
    </>
  );
}
export function PatientPortal({ data }) {
  const a = data.appointments.find((a) =>
    ["Confirmed", "Waiting", "In consultation"].includes(a.status),
  );
  return (
    <>
      <PageTitle
        title="My health"
        subtitle="Manage your appointments, queue and results."
      >
        <LinkButton to="/book">Book appointment</LinkButton>
      </PageTitle>
      <section className="welcome medical-pattern">
        <div>
          <h2>Welcome, {data.user?.name || "Nusrat"}.</h2>
          <p>Plan your next visit or view updates from your care team.</p>
        </div>
        <span className="stat-icon teal">
          <Activity size={28} />
        </span>
      </section>
      <div className="stats-grid three">
        <Stat
          icon={CalendarDays}
          label="Upcoming visit"
          value={a?.time || "—"}
          detail={a?.date || "No appointment"}
        />
        <Stat
          icon={Clock}
          label="Queue serial"
          value={a?.serial ?? "—"}
          detail={a?.status || "Not checked in"}
          tone="blue"
        />
        <Stat
          icon={FileText}
          label="Approved reports"
          value={data.diagnostics.filter((d) => d.status === "Approved").length}
          detail="Your available results"
          tone="green"
        />
      </div>
      <div className="dashboard-grid">
        <Panel title="Your next appointment">
          {a ? (
            <>
              <Person name={a.doctor} sub={a.branch} />
              <p>
                {a.date} · {a.time}
              </p>
              <Badge value={a.status} />
              <div className="actions">
                <LinkButton to="/queue">View live queue</LinkButton>
                <LinkButton to="/appointments" secondary>
                  Appointments
                </LinkButton>
              </div>
            </>
          ) : (
            <p>No appointments</p>
          )}
        </Panel>
        <Panel title="Quick actions">
          <div className="quick-links">
            {[
              [CalendarDays, "Book a visit", "/book"],
              [Stethoscope, "Find doctors", "/doctors"],
              [FileText, "Medical reports", "/reports"],
              [CreditCard, "Billing history", "/billing"],
            ].map(([Icon, label, link]) => (
              <Link to={link} key={link}>
                <Icon size={20} />
                {label}
                <ArrowRight size={16} />
              </Link>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}
export function Gallery() {
  const [query, setQuery] = useState("");
  let pages = [
    ...publicPages,
    ...navigation.filter((n) => n.path != "/ui"),
  ].filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.description.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <PageTitle
        title="UI gallery"
        subtitle="Choose any page to preview the design. No login required."
      />
      <div className="notice">
        <strong>Design preview:</strong> These links show isolated fictional
        sample records. Sign in to use the connected application.
      </div>
      <div className="gallery-toolbar">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Search page designs…"
        />
        <span className="muted">{pages.length} page designs</span>
      </div>
      <div className="gallery-grid">
        {pages.map(({ icon: Icon, ...p }) => (
          <Link
            to={
              ["/", "/login", "/register"].includes(p.path)
                ? p.path
                : p.path + "?preview=1"
            }
            className="gallery-card"
            key={p.path}
          >
            <span className="stat-icon teal">
              <Icon size={22} />
            </span>
            <div>
              <h3>{p.name}</h3>
              <p>{p.description}</p>
            </div>
            <ArrowUpRight size={19} />
          </Link>
        ))}
      </div>
      {!pages.length && <p>No matching pages.</p>}
    </>
  );
}
