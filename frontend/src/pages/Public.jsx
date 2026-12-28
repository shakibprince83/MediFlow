import ThemeToggle from "../components/ThemeToggle";
import { request } from "../services/api";
import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Clock,
  FlaskConical,
  ShieldCheck,
  HeartPulse,
  Stethoscope,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { Brand, Field, LinkButton } from "../components/UI";
export function Home() {
  return (
    <div className="public-page">
      <nav className="public-nav">
        <Brand />
        <div>
          <ThemeToggle />
          <Link to="/login" className="btn secondary">
            Sign in
          </Link>
          <Link to="/register" className="btn primary">
            Get started <ArrowRight size={16} />
          </Link>
        </div>
      </nav>
      <main className="home-main">
        <section className="hero medical-pattern">
          <div className="hero-copy">
            <span className="eyebrow">
              <Activity size={16} /> Healthcare made simpler
            </span>
            <h1>Better care starts with a connected experience.</h1>
            <p>
              Find your doctor, book appointments, follow your live queue and
              access diagnostic reports — all in one place.
            </p>
            <div className="hero-actions">
              <LinkButton to="/book">Book an appointment</LinkButton>
              <LinkButton to="/login" secondary>
                Sign in
              </LinkButton>
            </div>
            <div className="trust">
              <ShieldCheck size={19} /> Fictional healthcare platform
            </div>
          </div>
          <div className="hero-visual">
            <div className="medical-emblem">
              <HeartPulse size={78} strokeWidth={1.3} />
            </div>
            <article className="float-card fc-one">
              <span className="stat-icon teal">
                <CalendarDays />
              </span>
              <div>
                <strong>Appointments</strong>
                <small>Find your next available slot</small>
              </div>
            </article>
            <article className="float-card fc-two">
              <span className="stat-icon green">
                <CheckCircle2 />
              </span>
              <div>
                <strong>Reports ready</strong>
                <small>Access approved results</small>
              </div>
            </article>
            <article className="float-card fc-three">
              <span className="stat-icon blue">
                <Clock />
              </span>
              <div>
                <strong>Live queue</strong>
                <small>Know when it's your turn</small>
              </div>
            </article>
          </div>
        </section>
        <section className="features">
          <h2>Everything you need for a smoother visit</h2>
          <div className="feature-grid">
            {[
              [
                Stethoscope,
                "Find a doctor",
                "Explore specialties and availability.",
                "/doctors",
              ],
              [
                CalendarDays,
                "Book appointments",
                "Choose a convenient date and time.",
                "/book",
              ],
              [
                Clock,
                "Track your queue",
                "See your serial and current progress.",
                "/queue",
              ],
              [
                FlaskConical,
                "View test reports",
                "Access your approved diagnostic results.",
                "/reports",
              ],
            ].map(([Icon, title, desc, path]) => (
              <Link className="feature" to={path} key={title}>
                <span className="stat-icon teal">
                  <Icon size={23} />
                </span>
                <h3>{title}</h3>
                <p>{desc}</p>
                <span className="mini-link">
                  Explore <ArrowRight size={15} />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <footer className="public-footer">
        <Brand />
        <p>2026 MediFlow · All records shown are fictional.</p>

      </footer>
    </div>
  );
}
export function Auth({ register = false, onSession }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const f = Object.fromEntries(new FormData(e.currentTarget));
    if (register) f.age = Number(f.age);
    setBusy(true);
    setMessage("");
    try {
      const result = await request(
        register ? "/auth/register" : "/auth/login",
        { method: "POST", body: f },
      );
      onSession(result);
      const home = ({ patient: "/patient", doctor: "/appointments", lab: "/diagnostics", approver: "/approvals" })[result.user.role] || "/dashboard";
      const destination = location.state?.from;
      navigate(typeof destination === "string" && destination.startsWith("/") && !destination.startsWith("//") ? destination : home, { replace: true });
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <section className="auth-visual medical-pattern">
        <Brand />
        <div>
          <span className="medical-emblem">
            <HeartPulse size={70} />
          </span>
          <h1>Care that stays connected.</h1>
          <p>
            Your appointments, reports and healthcare journey, in one simple
            workspace.
          </p>
          <div className="auth-benefits">
            <span>
              <CheckCircle2 /> Convenient appointment booking
            </span>
            <span>
              <CheckCircle2 /> Real-time queue visibility
            </span>
            <span>
              <CheckCircle2 /> Easy access to reports
            </span>
          </div>
        </div>
      </section>
      <main className="auth-main">
        <Link to="/" className="back-link">
          ← Back to home
        </Link>
        <div className="auth-form">
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <p>
            {register
              ? "Register to manage your healthcare journey."
              : "Sign in to your MediFlow workspace."}
          </p>
          <div className="notice">
            Assessment environment. Use only fictional patient details.
          </div>
          <form onSubmit={submit}>
            {register && (
              <>
                <Field
                  label="Full name"
                  name="name"
                  placeholder="Your full name"
                />
                <Field
                  label="Phone number"
                  name="phone"
                  type="tel"
                  placeholder="01XXXXXXXXX"
                />
                <Field label="Age" name="age" type="number" min="0" max="120" />
              </>
            )}
            <Field
              label="Email address"
              name="email"
              type="email"
              placeholder="demo@example.com"
            />
            <Field label="Password">
              <div className="password">
                <input
                  required
                  name="password"
                  aria-label="Password"
                  type={show ? "text" : "password"}
                  minLength={8}
                  placeholder="At least 8 characters"
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </Field>
            <button className="btn primary full" disabled={busy}>
              {busy ? "Please wait…" : register ? "Create account" : "Sign in"}{" "}
              <ArrowRight size={16} />
            </button>
          </form>
          {message && (
            <p role="status" className="notice">
              {message}
            </p>
          )}
          <p className="auth-switch">
            {register ? "Already have an account?" : "New to MediFlow?"}{" "}
            <Link to={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create an account"}
            </Link>
          </p>
          <div className="auth-theme-toggle"><ThemeToggle /></div>
        </div>
      </main>
    </div>
  );
}
