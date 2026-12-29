import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Clock,
  CheckCircle2,
  UserRound,
  Stethoscope,
  ArrowRight,
  Play,
  Plus,
  Search,
} from "lucide-react";
import {
  PageTitle,
  Panel,
  FilterTable,
  Badge,
  Person,
  Field,
  Modal,
  AddButton,
  LinkButton,
  Money,
  Stat,
  DataTable,
  SearchBox,
} from "../components/UI";
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const branchNames = (data) => data.branches.map((b) => b.name);
const availableSlots = (data, id) =>
  data.slots.filter((s) => s.doctorId === id).map((s) => s.time);
const isStaff = (data) =>
  ["admin", "receptionist"].includes(data.role);
export function Doctors({ data }) {
  const branches = branchNames(data);
  const [q, S] = useState("");
  const [branch, B] = useState("All");
  const [specialty, SP] = useState("All");
  const doctors = data.doctors.filter(
    (d) =>
      d.name.toLowerCase().includes(q.toLowerCase()) &&
      (branch === "All" || d.branch === branch) &&
      (specialty === "All" || d.specialty === specialty),
  );
  return (
    <>
      <PageTitle
        title="Doctors"
        subtitle="Find the right specialist and check availability."
      >
        {["admin", "doctor"].includes(data.role) && (
          <LinkButton to="/schedule" secondary>
            Manage schedule
          </LinkButton>
        )}
      </PageTitle>
      <div className="toolbar">
        <SearchBox value={q} onChange={S} placeholder="Search doctors…" />
        <select
          aria-label="Branch"
          value={branch}
          onChange={(e) => B(e.target.value)}
        >
          <option>All</option>
          {branches.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select
          aria-label="Specialty"
          value={specialty}
          onChange={(e) => SP(e.target.value)}
        >
          <option>All</option>
          {[...new Set(data.doctors.map((d) => d.specialty))].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="doctor-grid">
        {doctors.map((d) => (
          <article className="panel doctor-card" key={d.id}>
            <div className="doctor-top">
              <span className="doctor-avatar">
                <Stethoscope size={34} />
                <small>{d.initials}</small>
              </span>
              <Badge value={d.availability} />
            </div>
            <h2>{d.name}</h2>
            <p className="specialty">{d.specialty}</p>
            <p className="muted">{d.branch} branch</p>
            <div className="doctor-bottom">
              <span>
                Consultation fee
                <strong>
                  <Money value={d.fee} />
                </strong>
              </span>
              {data.role === "doctor" ? null : d.availability ===
                "Available" ? (
                <Link
                  className="btn primary"
                  to={
                    "/book?doctor=" + d.id
                  }
                >
                  Book <ArrowRight size={15} />
                </Link>
              ) : (
                <button className="btn secondary" disabled>
                  Unavailable
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!doctors.length && <p>No matching doctors.</p>}
    </>
  );
}
export function Patients({ data, actions }) {
  const branches = branchNames(data);
  const [open, O] = useState(false);
  const [selected, S] = useState(null);
  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    if (await actions.addPatient({ ...f, age: Number(f.age) })) O(false);
  }
  return (
    <>
      <PageTitle
        title="Patients"
        subtitle="Manage patient profiles across all branches."
      >
        {isStaff(data) && (
          <AddButton onClick={() => O(true)}>Register patient</AddButton>
        )}
      </PageTitle>
      <Panel>
        <FilterTable
          items={data.patients}
          columns={[
            "Patient",
            "Age",
            "Phone",
            "Branch",
            "Last visit",
            "Action",
          ]}
          filters={branches}
          placeholder="Search patient name or ID…"
          renderRow={(p) => (
            <>
              <td>
                <Person name={p.name} sub={p.id} />
              </td>
              <td>{p.age}</td>
              <td>{p.phone}</td>
              <td>{p.branch}</td>
              <td>{p.lastVisit}</td>
              <td>
                <button className="text-btn" onClick={() => S(p)}>
                  View profile
                </button>
              </td>
            </>
          )}
        />
      </Panel>
      {open && (
        <Modal title="Register patient" onClose={() => O(false)}>
          <form onSubmit={submit}>
            <Field label="Full name" name="name" />
            <Field label="Age" name="age" type="number" min="0" max="120" />
            <Field label="Phone" name="phone" type="tel" />
            <Field label="Branch">
              <select name="branch">
                {branches.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </Field>
            <button className="btn primary full">Register patient</button>
          </form>
        </Modal>
      )}
      {selected && (
        <Modal title="Patient profile" onClose={() => S(null)}>
          <Person name={selected.name} sub={selected.id} />
          <div className="detail-list">
            <p>
              Age <strong>{selected.age}</strong>
            </p>
            <p>
              Phone <strong>{selected.phone}</strong>
            </p>
            <p>
              Branch <strong>{selected.branch}</strong>
            </p>
            <p>
              Last visit <strong>{selected.lastVisit}</strong>
            </p>
          </div>
          <h3>Appointment history</h3>
          {data.appointments
            .filter(
              (a) => a.patientId === selected.id,
            )
            .map((a) => (
              <div className="list-row" key={a.id}>
                <span>
                  {a.doctor} · {a.date}
                </span>
                <Badge value={a.status} />
              </div>
            ))}
        </Modal>
      )}
    </>
  );
}
export function Booking({ data, actions }) {
  const branches = branchNames(data);
  const params = new URLSearchParams(window.location.hash.split("?")[1]);
  const initial = data.doctors.find((d) => d.id === params.get("doctor"));
  const [branch, B] = useState(initial?.branch || branches[0]);
  const [doctor, D] = useState(initial?.id || "");
  const [patient, P] = useState(data.patients[0]?.id || "");
  const [date, DT] = useState(today());
  const [slot, S] = useState("");
  const [error, E] = useState("");
  const nav = useNavigate();
  const doc = data.doctors.find((d) => d.id === doctor);
  const available = data.doctors.filter(
    (d) => d.branch === branch && d.availability === "Available",
  );
  const taken = (s) =>
    data.bookedSlots.some(
      (a) => a.doctorId === doc?.id && a.date === date && a.time === s,
    );
  async function submit(e) {
    e.preventDefault();
    if (!doc || !slot || taken(slot)) {
      E("Choose an available doctor and time slot.");
      return;
    }
    if (
      await actions.book({
        patientId: patient,
        doctorId: doc.id,
        date,
        time: slot,
      })
    )
      nav("/appointments");
  }
  return (
    <>
      <PageTitle
        title="Book an appointment"
        subtitle="Choose your branch, doctor and preferred consultation time."
      />
      <form className="booking-layout" onSubmit={submit}>
        <Panel title="Appointment details">
          <div className="form-grid">
            <Field label="Patient">
              <select
                value={patient}
                onChange={(e) => P(e.target.value)}
                required
              >
                {data.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.id}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Branch">
              <select
                value={branch}
                onChange={(e) => {
                  B(e.target.value);
                  D("");
                  S("");
                }}
              >
                {branches.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </Field>
            <Field label="Doctor">
              <select
                required
                value={doctor}
                onChange={(e) => {
                  D(e.target.value);
                  S("");
                }}
              >
                <option value="">Select doctor</option>
                {available.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {d.specialty}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Appointment date"
              type="date"
              min={today()}
              value={date}
              onChange={(e) => {
                DT(e.target.value);
                S("");
              }}
            />
          </div>
          <h3>Available time slots</h3>
          <p className="muted">Select one consultation time.</p>
          <div className="slots">
            {availableSlots(data, doctor).map((s) => (
              <button
                type="button"
                disabled={!doc || taken(s)}
                className={"slot " + (s === slot ? "selected" : "")}
                key={s}
                onClick={() => {
                  S(s);
                  E("");
                }}
              >
                {s}
                {doc && taken(s) && <small>Booked</small>}
              </button>
            ))}
          </div>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </Panel>
        <Panel title="Booking summary">
          <div className="summary-icon">
            <CalendarDays size={30} />
          </div>
          <div className="detail-list">
            <p>
              Patient{" "}
              <strong>
                {data.patients.find((p) => p.id === patient)?.name ||
                  "Select patient"}
              </strong>
            </p>
            <p>
              Branch <strong>{branch}</strong>
            </p>
            <p>
              Doctor <strong>{doc?.name || "Not selected"}</strong>
            </p>
            <p>
              Date <strong>{date}</strong>
            </p>
            <p>
              Time <strong>{slot || "Not selected"}</strong>
            </p>
            <p>
              Consultation fee{" "}
              <strong>
                <Money value={doc?.fee || 0} />
              </strong>
            </p>
          </div>
          <button
            className="btn primary full"
            disabled={!doc || !slot || !patient || data.busy}
          >
            Confirm appointment <ArrowRight size={17} />
          </button>
          <p className="muted small">
            Availability is verified again by the server when you book.
          </p>
        </Panel>
      </form>
    </>
  );
}
export function Appointments({ data, actions }) {
  const [item, I] = useState(null);
  const [time, T] = useState("");
  const [error, E] = useState("");
  const [rescheduleDate, SD] = useState(today());
  return (
    <>
      <PageTitle
        title="Appointments"
        subtitle="Manage bookings, patient check-ins and appointment changes."
      >
        {data.role !== "doctor" && (
          <LinkButton to="/book">Book appointment</LinkButton>
        )}
      </PageTitle>
      <Panel>
        <FilterTable
          items={data.appointments}
          columns={[
            "Patient",
            "Doctor",
            "Date / Time",
            "Branch",
            "Status",
            "Action",
          ]}
          filters={[
            "Confirmed",
            "Waiting",
            "In consultation",
            "Completed",
            "Cancelled",
          ]}
          renderRow={(a) => (
            <>
              <td>
                <Person name={a.patient} sub={a.id} />
              </td>
              <td>{a.doctor}</td>
              <td>
                {a.date}
                <small className="cell-sub">{a.time}</small>
              </td>
              <td>{a.branch}</td>
              <td>
                <Badge value={a.status} />
              </td>
              <td>
                <div className="row-actions">
                  {data.role === "doctor" && ["Confirmed", "Waiting"].includes(a.status) && (
                    <button
                      className="text-btn"
                      disabled={data.busy}
                      onClick={() => actions.appointmentStatus(a.id, "In consultation")}
                    >
                      Start consultation
                    </button>
                  )}
                  {data.role === "doctor" && a.status === "In consultation" && (
                    <button
                      className="text-btn"
                      disabled={data.busy}
                      onClick={() => {
                        if (window.confirm("Check out this patient and complete the visit?"))
                          actions.appointmentStatus(a.id, "Completed");
                      }}
                    >
                      Check out patient
                    </button>
                  )}
                  {isStaff(data) && a.status === "Confirmed" && (
                    <button
                      className="text-btn"
                      onClick={() => actions.appointmentStatus(a.id, "Waiting")}
                    >
                      Check in
                    </button>
                  )}
                  {data.role !== "doctor" &&
                    ["Confirmed", "Waiting"].includes(a.status) && (
                      <>
                        <button
                          className="text-btn"
                          onClick={() => {
                            I(a);
                            SD(a.date);
                            T(a.time);
                            E("");
                          }}
                        >
                          Reschedule
                        </button>
                        <button
                          className="text-btn danger"
                          onClick={() =>
                            actions.appointmentStatus(a.id, "Cancelled")
                          }
                        >
                          Cancel
                        </button>
                      </>
                    )}
                </div>
              </td>
            </>
          )}
        />
      </Panel>
      {item && (
        <Modal title="Reschedule appointment" onClose={() => I(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                data.appointments.some(
                  (a) =>
                    a.id !== item.id &&
                    a.doctor === item.doctor &&
                    a.date === rescheduleDate &&
                    a.time === time &&
                    !["Cancelled", "No-show"].includes(a.status),
                )
              ) {
                E("This slot is already booked.");
                return;
              }
              if (
                await actions.updateAppointment(item.id, {
                  time,
                  date: rescheduleDate,
                })
              )
                I(null);
            }}
          >
            <p>
              {item.patient} · {item.doctor}
            </p>
            <Field
              label="New date"
              type="date"
              min={today()}
              value={rescheduleDate}
              onChange={(e) => SD(e.target.value)}
            />
            <Field label="New time">
              <select value={time} onChange={(e) => T(e.target.value)}>
                {availableSlots(
                  data,
                  item.doctorId ||
                    data.doctors.find((d) => d.name === item.doctor)?.id,
                ).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            {error && <p className="error">{error}</p>}
            <button className="btn primary full">Save changes</button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function Queue({ data, actions }) {
  const [doctor, D] = useState(
    data.ownDoctor ||
      data.appointments[0]?.doctorId ||
      data.doctors[0]?.id ||
      "",
  );
  const [date, DT] = useState(
    data.appointments[0]?.date || today(),
  );
  const canManage = isStaff(data) || data.role === "doctor";
  const queue = data.queue
    .filter(
      (a) =>
        a.doctorId === doctor &&
        a.date === date &&
        ["Waiting", "In consultation", "Completed", "No-show"].includes(
          a.status,
        ),
    )
    .sort((a, b) => a.serial - b.serial);
  const now = queue.find((a) => a.status === "In consultation");
  const waiting = queue.filter((a) => a.status === "Waiting");
  const own = queue.find(
    (a) => a.own && ["Waiting", "In consultation"].includes(a.status),
  );
  const ahead = own
    ? waiting.filter((a) => a.serial < own.serial).length +
      (now && !now.own ? 1 : 0)
    : null;
  return (
    <>
      <PageTitle
        title="Live patient queue"
        subtitle="Monitor current serials and consultation progress."
      >
        <span className="badge green">
          <i /> Live queue
        </span>
      </PageTitle>
      <div className="toolbar">
        <Field label="Doctor">
          <select value={doctor} onChange={(e) => D(e.target.value)}>
            {data.doctors
              .filter((d) => !data.ownDoctor || data.ownDoctor === d.id)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
          </select>
        </Field>
        <Field
          label="Queue date"
          type="date"
          value={date}
          onChange={(e) => DT(e.target.value)}
        />
      </div>
      <div className="queue-hero medical-pattern">
        <div>
          <span className="eyebrow">Now serving</span>
          <strong>{now ? String(now.serial).padStart(3, "0") : "—"}</strong>
          <p>{now?.patient || "Ready for next patient"}</p>
        </div>
        <div>
          <span>Waiting</span>
          <strong>{waiting.length}</strong>
          <p>Patients in queue</p>
        </div>
        <div>
          <span>Next serial</span>
          <strong>
            {waiting[0] ? String(waiting[0].serial).padStart(3, "0") : "—"}
          </strong>
          <p>{waiting[0]?.patient || "No waiting patients"}</p>
        </div>
      </div>
      {!canManage && own && (
        <div className="notice">
          Your serial: {own.serial} · {ahead} patient(s) ahead · {own.status}
        </div>
      )}
      <Panel
        title={canManage ? "Queue controls" : "Queue progress"}
        subtitle="Updates automatically. Other patients are anonymous in the patient portal."
        action={
          canManage && (
            <button
              className="btn primary"
              disabled={!!now || !waiting.length}
              onClick={() =>
                actions.appointmentStatus(waiting[0].id, "In consultation")
              }
            >
              <Play size={16} /> Call next
            </button>
          )
        }
      >
        <DataTable
          columns={["Serial", "Patient", "Time", "Status", "Action"]}
          rows={queue}
          renderRow={(a) => (
            <>
              <td>
                <strong className="serial">
                  {String(a.serial).padStart(3, "0")}
                </strong>
              </td>
              <td>{a.patient}</td>
              <td>{a.time}</td>
              <td>
                <Badge value={a.status} />
              </td>
              <td>
                {canManage && a.status === "In consultation" ? (
                  <button
                    className="text-btn"
                    disabled={data.busy}
                    onClick={() => {
                      if (data.role !== "doctor" || window.confirm("Check out this patient and complete the visit?"))
                        actions.appointmentStatus(a.id, "Completed");
                    }}
                  >
                    {data.role === "doctor" ? "Check out patient" : "Complete"}
                  </button>
                ) : canManage && a.status === "Waiting" ? (
                  <button
                    className="text-btn danger"
                    onClick={() => actions.appointmentStatus(a.id, "No-show")}
                  >
                    No-show
                  </button>
                ) : null}
              </td>
            </>
          )}
        />
      </Panel>
    </>
  );
}
export function Schedule({ data, actions }) {
  const [doctor, D] = useState(data.ownDoctor || data.doctors[0]?.id || "");
  const [date, DT] = useState(today());
  const doc = data.doctors.find((d) => d.id === doctor);
  if (!doc)
    return (
      <PageTitle
        title="Doctor schedule"
        subtitle="No doctor profile available."
      />
    );
  return (
    <>
      <PageTitle
        title="Doctor schedule"
        subtitle="Review consultation hours and update availability."
      />
      <div className="dashboard-grid">
        <Panel title="Availability">
          <Field label="Doctor">
            <select value={doctor} onChange={(e) => D(e.target.value)}>
              {data.doctors
                .filter((d) => !data.ownDoctor || d.id === data.ownDoctor)
                .map((d) => (
                  <option value={d.id} key={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field
            label="Date"
            type="date"
            value={date}
            onChange={(e) => DT(e.target.value)}
          />
          <div className="list-row">
            <span>
              {doc.branch} · {doc.specialty}
            </span>
            <Badge value={doc.availability} />
          </div>
          <button
            className="btn secondary full"
            onClick={() =>
              actions.toggleDoctor(
                doc.id,
                doc.availability === "Available" ? "On leave" : "Available",
              )
            }
          >
            {doc.availability === "Available"
              ? "Mark unavailable"
              : "Mark available"}
          </button>
        </Panel>
        <Panel title="Consultation slots" subtitle={date}>
          <div className="slots">
            {availableSlots(data, doctor).map((s) => {
              const booked = data.bookedSlots.some(
                (a) => a.doctorId === doc.id && a.date === date && a.time === s,
              );
              return (
                <div key={s} className={"slot " + (booked ? "booked" : "")}>
                  {s}
                  <small>{booked ? "Booked" : "Available"}</small>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </>
  );
}
export function Consultation({ data, actions }) {
  const [id, I] = useState(data.appointments[0]?.id || "");
  const [notes, N] = useState(data.appointments[0]?.notes || "");
  const [test, T] = useState("");
  const a = data.appointments.find((a) => a.id === id);
  return (
    <>
      <PageTitle
        title="Consultation"
        subtitle="Review patient details and create diagnostic requests."
      />
      <div className="dashboard-grid">
        <Panel title="Patient consultation">
          <Field label="Appointment">
            <select
              value={id}
              onChange={(e) => {
                I(e.target.value);
                N(
                  data.appointments.find((a) => a.id === e.target.value)
                    ?.notes || "",
                );
              }}
            >
              {data.appointments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.patient} — {a.doctor}
                </option>
              ))}
            </select>
          </Field>
          {a && (
            <>
              <Person name={a.patient} sub={a.id} />
              <p>
                {a.doctor} · {a.date}
              </p>
              <Badge value={a.status} />
              {a.status === "In consultation" && (
                <div className="actions">
                  <button
                    type="button"
                    className="btn primary"
                    disabled={data.busy}
                    onClick={() => {
                      if (window.confirm("Check out this patient and complete the visit?"))
                        actions.appointmentStatus(a.id, "Completed");
                    }}
                  >
                    Check out patient
                  </button>
                </div>
              )}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  actions.saveNote(a.id, notes);
                }}
              >
                <Field label="Fictional consultation notes">
                  <textarea
                    required
                    value={notes}
                    onChange={(e) => N(e.target.value)}
                    rows="5"
                    placeholder="Fictional notes only"
                  />
                </Field>
                <button className="btn primary">Save notes</button>
              </form>
            </>
          )}
        </Panel>
        <Panel title="Diagnostic request">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (a && test) {
                if (
                  await actions.addDiagnostic({
                    appointmentId: a.id,
                    testId: test,
                  })
                )
                  T("");
              }
            }}
          >
            <Field label="Select test">
              <select required value={test} onChange={(e) => T(e.target.value)}>
                <option value="">Choose a test</option>
                {data.tests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Field>
            <button className="btn primary full" disabled={!a || !test}>
              Request test
            </button>
          </form>
          <div className="notice">
            Requests are added to the laboratory worklist.
          </div>
        </Panel>
      </div>
    </>
  );
}
