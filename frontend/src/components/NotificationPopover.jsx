import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";

export default function NotificationPopover({ notifications, actions, busy }) {
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const trigger = useRef(null);
  const unread = notifications.filter((item) => !item.read).length;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event) {
      if (!container.current?.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function follow(item) {
    if (!item.read) actions.read(item.id);
    setOpen(false);
  }

  return (
    <div className="notification-container" ref={container}>
      <button
        ref={trigger}
        type="button"
        className="icon-btn notification-link"
        aria-label={`Notifications, ${unread} unread`}
        aria-expanded={open}
        aria-controls="notification-popover"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={21} />
        {unread > 0 && <i aria-hidden="true" />}
      </button>
      {open && (
        <section id="notification-popover" className="notification-popover" aria-label="Notifications">
          <div className="popover-heading">
            <div>
              <strong>Notifications</strong>
              <small>{unread} unread</small>
            </div>
            <button
              type="button"
              className="text-btn"
              disabled={!unread || busy}
              onClick={actions.readAll}
            >
              <CheckCheck size={16} /> Mark all read
            </button>
          </div>
          <div className="popover-list">
            {notifications.length === 0 ? (
              <p className="popover-empty">No notifications yet.</p>
            ) : notifications.slice(0, 6).map((item) => (
              <article key={item.id} className={"popover-item" + (!item.read ? " unread" : "")}>
                <strong>{item.title}</strong>
                <p>{item.description}</p>
                <div className="popover-item-actions">
                  <small>{item.time}</small>
                  {!item.read && (
                    <button type="button" className="text-btn" disabled={busy}
                      onClick={() => actions.read(item.id)}>Mark read</button>
                  )}
                  {item.link?.startsWith("/") && !item.link.startsWith("//") && (
                    <Link className="mini-link" to={item.link} onClick={() => follow(item)}>View</Link>
                  )}
                </div>
              </article>
            ))}
          </div>
          <Link className="popover-footer" to="/notifications" onClick={() => setOpen(false)}>
            View all notifications
          </Link>
        </section>
      )}
    </div>
  );
}
