import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  FlaskConical,
  ClipboardCheck,
  FileText,
  CreditCard,
  Wallet,
  Building2,
  Bell,
  CheckCheck,
  Download,
  Clock,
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
} from "../components/UI";
const isStaff = (data) =>
  ["admin", "receptionist", "preview"].includes(data.role);
export function Diagnostics({ data, actions }) {
  const [selected, S] = useState(null);
  const [note, N] = useState("");
  return (
    <>
      <PageTitle
        title="Diagnostics"
        subtitle="Track samples from collection to report approval."
      >
        {data.role === "preview" && (
          <LinkButton to="/consultation">Request test</LinkButton>
        )}
      </PageTitle>
      <div className="stats-grid three">
        <Stat
          icon={FlaskConical}
          label="Requested"
          value={
            data.diagnostics.filter((d) => d.status === "Requested").length
          }
          detail="Awaiting sample"
        />
        <Stat
          icon={Clock}
          label="Processing"
          value={
            data.diagnostics.filter((d) =>
              ["Sample collected", "Processing"].includes(d.status),
            ).length
          }
          detail="Laboratory worklist"
          tone="blue"
        />
        <Stat
          icon={ClipboardCheck}
          label="Pending approval"
          value={
            data.diagnostics.filter((d) => d.status === "Pending approval")
              .length
          }
          detail="Awaiting reviewer"
          tone="amber"
        />
      </div>
      <Panel>
        <FilterTable
          items={data.diagnostics}
          columns={["Test / Order", "Patient", "Branch", "Status", "Action"]}
          filters={[
            "Requested",
            "Sample collected",
            "Processing",
            "Pending approval",
            "Approved",
          ]}
          renderRow={(d) => (
            <>
              <td>
                <strong>{d.test}</strong>
                <small className="cell-sub">{d.id}</small>
              </td>
              <td>{d.patient}</td>
              <td>{d.branch}</td>
              <td>
                <Badge value={d.status} />
              </td>
              <td>
                {data.role !== "admin" && d.status === "Requested" ? (
                  <button
                    className="text-btn"
                    onClick={() => actions.testStatus(d.id, "Sample collected")}
                  >
                    Collect sample
                  </button>
                ) : data.role !== "admin" && d.status === "Sample collected" ? (
                  <button
                    className="text-btn"
                    onClick={() => actions.testStatus(d.id, "Processing")}
                  >
                    Start processing
                  </button>
                ) : data.role !== "admin" && d.status === "Processing" ? (
                  <button
                    className="text-btn"
                    onClick={() => {
                      S(d);
                      N("");
                    }}
                  >
                    Enter result
                  </button>
                ) : data.role !== "admin" && d.status === "Approved" ? (
                  <Link className="text-btn" to="/reports">
                    View report
                  </Link>
                ) : (
                  <span className="muted">—</span>
                )}
              </td>
            </>
          )}
        />
      </Panel>
      {selected && (
        <Modal title="Enter diagnostic result" onClose={() => S(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await actions.testStatus(selected.id, "Pending approval", note)
              )
                S(null);
            }}
          >
            <p>
              {selected.test} · {selected.patient}
            </p>
            <Field label="Fictional result">
              <textarea
                rows="5"
                required
                value={note}
                onChange={(e) => N(e.target.value)}
                placeholder="Enter a fictional demonstration result"
              />
            </Field>
            <button className="btn primary full">Submit for approval</button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function Approvals({ data, actions }) {
  const [selected, S] = useState(null);
  const rows = data.diagnostics.filter((d) => d.status === "Pending approval");
  return (
    <>
      <PageTitle
        title="Report approvals"
        subtitle="Review submitted results before patient delivery."
      />
      <Panel
        title="Pending review"
        subtitle={rows.length + " reports awaiting approval"}
      >
        <DataTable
          columns={["Order", "Patient", "Test", "Date", "Action"]}
          rows={rows}
          renderRow={(d) => (
            <>
              <td>{d.id}</td>
              <td>{d.patient}</td>
              <td>{d.test}</td>
              <td>{d.date}</td>
              <td>
                <button className="btn secondary" onClick={() => S(d)}>
                  Review report
                </button>
              </td>
            </>
          )}
        />
      </Panel>
      {selected && (
        <Modal title="Review diagnostic report" onClose={() => S(null)}>
          <p>
            <strong>{selected.test}</strong> · {selected.patient}
          </p>
          <div className="notice">
            {selected.result || "No result entered."}
          </div>
          <p className="muted">
            Fictional results only. Approval is recorded in PostgreSQL.
          </p>
          <button
            className="btn primary full"
            onClick={async () => {
              if (await actions.testStatus(selected.id, "Approved")) S(null);
            }}
          >
            Approve report
          </button>
        </Modal>
      )}
    </>
  );
}
export function Reports({ data }) {
  const [selected, S] = useState(null);
  const rows = data.diagnostics.filter((d) => d.status === "Approved");
  function download(d) {
    const blob = new Blob(
      [
        "MediFlow — Fictional demo report\n" +
          d.id +
          "\nPatient: " +
          d.patient +
          "\nTest: " +
          d.test +
          "\nResult: " +
          d.result +
          "\nNot for clinical use.",
      ],
      { type: "text/plain" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = d.id + "-demo-report.txt";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <PageTitle
        title="Medical reports"
        subtitle="Access approved diagnostic results."
      />
      <div className="notice">
        All reports are fictional. This preview is not for clinical use.
      </div>
      <Panel>
        <FilterTable
          items={rows}
          columns={["Report", "Patient", "Test", "Date", "Status", "Actions"]}
          renderRow={(d) => (
            <>
              <td>
                <FileText size={16} /> {d.id}
              </td>
              <td>{d.patient}</td>
              <td>{d.test}</td>
              <td>{d.date}</td>
              <td>
                <Badge value="Approved" />
              </td>
              <td>
                <div className="row-actions">
                  <button className="text-btn" onClick={() => S(d)}>
                    View
                  </button>
                  <button
                    className="icon-btn"
                    aria-label="Download demo report"
                    onClick={() => download(d)}
                  >
                    <Download size={18} />
                  </button>
                </div>
              </td>
            </>
          )}
        />
      </Panel>
      {selected && (
        <Modal title="Medical report" onClose={() => S(null)}>
          <div className="report-preview">
            <FileText size={30} />
            <h2>{selected.test}</h2>
            <p>
              {selected.patient} · {selected.id}
            </p>
            <Badge value="Approved" />
            <hr />
            <p>{selected.result}</p>
            <p className="muted">
              Fictional demonstration. Not for clinical use.
            </p>
          </div>
          <button
            className="btn primary full"
            onClick={() => download(selected)}
          >
            <Download size={18} /> Download demo report
          </button>
        </Modal>
      )}
    </>
  );
}
export function Billing({ data, actions }) {
  const [selected, S] = useState(null);
  const [amount, A] = useState("");
  const [create, C] = useState(false);
  const net = (i) => i.amount - i.discount;
  const balance = (i) => net(i) - i.paid;
  const total = data.invoices.reduce((s, i) => s + net(i), 0),
    paid = data.invoices.reduce((s, i) => s + i.paid, 0);
  return (
    <>
      <PageTitle
        title="Billing and payments"
        subtitle="Manage consultation fees, diagnostic charges and outstanding balances."
      >
        {isStaff(data) && (
          <AddButton onClick={() => C(true)}>Create invoice</AddButton>
        )}
      </PageTitle>
      <div className="stats-grid three">
        <Stat
          icon={CreditCard}
          label="Total invoiced"
          value={"৳" + total.toLocaleString()}
          detail="Net charges"
        />
        <Stat
          icon={Wallet}
          label="Collected"
          value={"৳" + paid.toLocaleString()}
          detail="Payments received"
          tone="green"
        />
        <Stat
          icon={Clock}
          label="Outstanding"
          value={"৳" + (total - paid).toLocaleString()}
          detail="Remaining balances"
          tone="amber"
        />
      </div>
      <Panel>
        <FilterTable
          items={data.invoices}
          columns={[
            "Invoice",
            "Patient / Service",
            "Net amount",
            "Paid",
            "Outstanding",
            "Status",
            "Action",
          ]}
          renderRow={(i) => (
            <>
              <td>{i.id}</td>
              <td>
                <strong>{i.patient}</strong>
                <small className="cell-sub">{i.service}</small>
              </td>
              <td>
                <Money value={net(i)} />
              </td>
              <td>
                <Money value={i.paid} />
              </td>
              <td>
                <Money value={balance(i)} />
              </td>
              <td>
                <Badge
                  value={
                    balance(i) === 0 ? "Paid" : i.paid ? "Partial" : "Unpaid"
                  }
                />
              </td>
              <td>
                <button
                  className="text-btn"
                  disabled={balance(i) === 0 || !isStaff(data)}
                  onClick={() => {
                    S(i);
                    A("");
                  }}
                >
                  Record payment
                </button>
              </td>
            </>
          )}
        />
      </Panel>
      {selected && (
        <Modal title="Record payment" onClose={() => S(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (Number(amount) > 0 && Number(amount) <= balance(selected)) {
                if (await actions.pay(selected.id, Number(amount))) S(null);
              }
            }}
          >
            <p>
              Outstanding:{" "}
              <strong>
                <Money value={balance(selected)} />
              </strong>
            </p>
            <Field
              label="Payment amount (BDT)"
              type="number"
              min="1"
              max={balance(selected)}
              step="1"
              value={amount}
              onChange={(e) => A(e.target.value)}
            />
            <button className="btn primary full">Save payment</button>
          </form>
        </Modal>
      )}
      {create && (
        <Modal title="Create invoice" onClose={() => C(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));
              if (Number(f.discount) > Number(f.amount)) {
                e.currentTarget.elements.discount.setCustomValidity(
                  "Discount cannot exceed charges",
                );
                e.currentTarget.elements.discount.reportValidity();
                return;
              }
              if (
                await actions.addInvoice({
                  ...f,
                  amount: Number(f.amount),
                  discount: Number(f.discount),
                  paid: 0,
                })
              )
                C(false);
            }}
          >
            <Field label="Patient">
              <select name="patientId">
                {data.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {p.id}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Service description" name="service" />
            <Field
              label="Charges (BDT)"
              name="amount"
              type="number"
              min="1"
              step="1"
            />
            <Field
              label="Discount (BDT)"
              name="discount"
              type="number"
              min="0"
              step="1"
              defaultValue="0"
              onChange={(e) => e.target.setCustomValidity("")}
            />
            <button className="btn primary full">Create invoice</button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function Branches({ data }) {
  const branches = data.branches.map((b) => b.name);
  return (
    <>
      <PageTitle
        title="Branches"
        subtitle="View healthcare center locations and current activity."
      />
      <div className="doctor-grid">
        {branches.map((b, i) => (
          <Panel key={b}>
            <span className="stat-icon teal">
              <Building2 />
            </span>
            <h2>{b} branch</h2>
            <p className="muted">MediFlow Diagnostic Center · Dhaka</p>
            <div className="detail-list">
              <p>
                Doctors{" "}
                <strong>
                  {data.doctors.filter((d) => d.branch === b).length}
                </strong>
              </p>
              <p>
                Appointments{" "}
                <strong>
                  {data.appointments.filter((a) => a.branch === b).length}
                </strong>
              </p>
              <p>
                Diagnostic orders{" "}
                <strong>
                  {data.diagnostics.filter((d) => d.branch === b).length}
                </strong>
              </p>
            </div>
            <Badge value="Available" />
          </Panel>
        ))}
      </div>
    </>
  );
}
export function Notifications({ data, actions }) {
  return (
    <>
      <PageTitle
        title="Notifications"
        subtitle="Keep up with appointment and diagnostic updates."
      >
        <button className="btn secondary" onClick={actions.readAll}>
          <CheckCheck size={18} /> Mark all as read
        </button>
      </PageTitle>
      <Panel>
        {data.notifications.map((n) => (
          <article
            key={n.id}
            className={"notification " + (!n.read ? "unread" : "")}
          >
            <span className="stat-icon teal">
              <Bell size={19} />
            </span>
            <div>
              <strong>{n.title}</strong>
              <p>{n.description}</p>
              <small>{n.time}</small>
            </div>
            <div className="notification-actions">
              {!n.read && (
                <button className="text-btn" onClick={() => actions.read(n.id)}>
                  Mark read
                </button>
              )}
              <Link className="mini-link" to={n.link}>
                View
              </Link>
            </div>
          </article>
        ))}
      </Panel>
    </>
  );
}
export function Audit({ data }) {
  return (
    <>
      <PageTitle
        title="Audit logs"
        subtitle="Monitor key changes made during this UI session."
      />
      <div className="notice">Critical activity is recorded on the server.</div>
      <Panel>
        <FilterTable
          items={data.audit}
          columns={["Time", "Action", "Reference", "Actor"]}
          renderRow={(a) => (
            <>
              <td>{a.time}</td>
              <td>{a.action}</td>
              <td>{a.reference}</td>
              <td>{a.actor}</td>
            </>
          )}
        />
      </Panel>
    </>
  );
}
