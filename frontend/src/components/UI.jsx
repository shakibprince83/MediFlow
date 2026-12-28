import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Search,
  X,
  Plus,
  Inbox,
  ChevronRight,
} from "lucide-react";
import { Link } from "react-router-dom";
export function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="brand-icon">
        <Activity size={25} />
      </span>
      <span>
        Medi<span>Flow</span>
        <small>Healthcare management</small>
      </span>
    </Link>
  );
}
export function PageTitle({ title, subtitle, children }) {
  return (
    <header className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="heading-actions">{children}</div>
    </header>
  );
}
export function Badge({ value }) {
  let tone =
    /approved|available|paid|completed|confirmed/.test(value.toLowerCase()) &&
    !/unpaid|partial/.test(value.toLowerCase())
      ? "green"
      : /cancel|leave|unpaid|no.show/.test(value.toLowerCase())
        ? "red"
        : /waiting|pending|partial|requested/.test(value.toLowerCase())
          ? "amber"
          : "blue";
  return (
    <span className={"badge " + tone}>
      <i />
      {value}
    </span>
  );
}
export function Panel({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={"panel " + className}>
      {title && (
        <div className="panel-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Stat({ icon: Icon, label, value, detail, tone = "teal" }) {
  return (
    <article className="stat">
      <span className={"stat-icon " + tone}>
        <Icon size={21} />
      </span>
      <p>{label}</p>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}
export function SearchBox({
  value,
  onChange,
  placeholder = "Search records…",
}) {
  return (
    <label className="search">
      <Search size={17} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function DataTable({
  columns,
  rows,
  renderRow,
  empty = "No matching records",
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i}>{renderRow(r)}</tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <div className="empty">
          <Inbox size={30} />
          <p>{empty}</p>
        </div>
      )}
    </div>
  );
}
export function Modal({ title, children, onClose }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && el) {
        const items = [
          ...el.querySelectorAll("button,input,select,textarea,a[href]"),
        ].filter((x) => !x.disabled);
        if (!items.length) return;
        const first = items[0],
          last = items.at(-1);
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === el)
        ) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
      >
        <div className="panel-heading">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function Field({ label, children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children ? (
        React.isValidElement(children) &&
        ["input", "select", "textarea"].includes(children.type) ? (
          React.cloneElement(children, { "aria-label": label })
        ) : (
          children
        )
      ) : (
        <input aria-label={label} required {...props} />
      )}
    </label>
  );
}
export function AddButton({ children, onClick }) {
  return (
    <button className="btn primary" onClick={onClick}>
      <Plus size={17} />
      {children}
    </button>
  );
}
export function LinkButton({ to, children, secondary = false }) {
  return (
    <Link className={"btn " + (secondary ? "secondary" : "primary")} to={to}>
      {children}
      <ArrowUpRight size={16} />
    </Link>
  );
}
export function FilterTable({
  items,
  columns,
  renderRow,
  filters = [],
  placeholder,
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const rows = items.filter(
    (r) =>
      JSON.stringify(r).toLowerCase().includes(query.toLowerCase()) &&
      (filter === "All" || Object.values(r).includes(filter)),
  );
  return (
    <>
      <div className="toolbar">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder={placeholder}
        />
        {!!filters.length && (
          <select
            aria-label="Filter records"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option>All</option>
            {filters.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        )}
        <span className="muted">{rows.length} records</span>
      </div>
      <DataTable columns={columns} rows={rows} renderRow={renderRow} />
    </>
  );
}
export function Money({ value }) {
  return <>৳{Number(value).toLocaleString("en-BD")}</>;
}
export function Person({ name, sub, initials }) {
  return (
    <div className="person">
      <span className="avatar">
        {initials ||
          name
            .split(" ")
            .map((s) => s[0])
            .slice(0, 2)
            .join("")}
      </span>
      <span>
        <strong>{name}</strong>
        {sub && <small>{sub}</small>}
      </span>
    </div>
  );
}
export function MiniLink({ to, children }) {
  return (
    <Link className="mini-link" to={to}>
      {children}
      <ChevronRight size={16} />
    </Link>
  );
}
