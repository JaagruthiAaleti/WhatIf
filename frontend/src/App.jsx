import { useMemo, useState } from "react";
import axios from "axios";
import {
  Activity, ArrowRight, CalendarDays, CheckCircle2, Clock3, Compass,
  GitBranch, MapPin, Route, ShieldCheck, TriangleAlert,
  WandSparkles, RefreshCw, ChevronDown, ChevronUp
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

function tomorrowLocalDate() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const year = tomorrow.getFullYear();
  const month = String(tomorrow.getMonth() + 1).padStart(2, "0");
  const day = String(tomorrow.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const initial = {
  goal: "Tomorrow I need to visit a hospital, go to a salon and do some shopping. Minimise travel time and avoid schedule conflicts.",
  startLocation: "Gachibowli, Hyderabad, India",
  date: tomorrowLocalDate(),
  startTime: "09:00",
  endTime: "18:00",
  priority: "min_travel",
  activitiesText: "Hospital | Apollo Hospitals Jubilee Hills, Hyderabad | 60\nSalon | Banjara Hills, Hyderabad, India | 90\nShopping | Inorbit Mall, Hyderabad | 120"
};

const statusStyles = {
  completed: "trace-status--completed",
  warning: "trace-status--warning",
  failed: "trace-status--failed"
};

function Field({ label, children, hint, className = "" }) {
  return (
    <label className={`field-group ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

function Stat({ icon: Icon, label, value, note }) {
  return (
    <div className="stat-item">
      <div className="stat-heading"><Icon size={16} aria-hidden="true" /><span>{label}</span></div>
      <div className="stat-value">{value}</div>
      {note && <div className="stat-note">{note}</div>}
    </div>
  );
}

function TraceItem({ item, index }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <article className="trace-item">
      <div className="trace-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</div>
      <div className="trace-card">
        <div className="trace-card-heading">
          <div className="trace-agent">{item.agent}</div>
          <span className={`trace-status ${statusStyles[item.status] || statusStyles.completed}`}>{item.status}</span>
        </div>
        <p className="trace-task">{item.task}</p>
        {item.tool && <p className="trace-tool">Tool · {item.tool}</p>}
        {(item.observation || item.inputSummary) && (
          <button
            type="button"
            onClick={() => setExpanded(value => !value)}
            className="trace-toggle"
            aria-expanded={expanded}
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {expanded ? "Hide observation" : "Inspect observation"}
          </button>
        )}
        {expanded && (
          <pre className="trace-observation">
            {JSON.stringify(item.observation || item.inputSummary, null, 2)}
          </pre>
        )}
      </div>
    </article>
  );
}

function EmptyWorkspace() {
  return (
    <section className="empty-workspace" aria-labelledby="empty-title">
      <div className="empty-topline">
        <span className="section-kicker">YOUR PLANNING DESK</span>
        <GitBranch size={17} aria-hidden="true" />
      </div>
      <div className="route-sketch" aria-hidden="true">
        <span className="route-sketch-point route-sketch-point--start" />
        <span className="route-sketch-path" />
        <span className="route-sketch-point route-sketch-point--middle" />
        <span className="route-sketch-path route-sketch-path--second" />
        <span className="route-sketch-point route-sketch-point--end" />
        <span className="route-sketch-label route-sketch-label--start">START</span>
        <span className="route-sketch-label route-sketch-label--end">YOUR DAY</span>
      </div>
      <div className="empty-copy">
        <span className="empty-overline">A little more intention. A lot less backtracking.</span>
        <h2 id="empty-title">Your day is<br />ready to take shape.</h2>
        <p>Set a starting point and tell us what matters. We’ll compare the routes, fit your stops into the time you have, and show you the trade-offs.</p>
      </div>
      <div className="empty-steps">
        <div><span>01</span><p>Set your boundaries</p></div>
        <div><span>02</span><p>Add the places that matter</p></div>
        <div><span>03</span><p>Choose a route that fits</p></div>
      </div>
      <div className="empty-footnote"><ShieldCheck size={15} /><span>Your plan stays yours. Nothing gets booked.</span></div>
    </section>
  );
}

function LoadingWorkspace() {
  return (
    <section className="loading-workspace" aria-live="polite" aria-busy="true">
      <div className="loading-mark"><RefreshCw size={21} /></div>
      <span className="section-kicker">WORKING THROUGH THE DETAILS</span>
      <h2>Finding a better way<br />through your day.</h2>
      <p>Resolving places, estimating routes and checking what fits in your time window.</p>
      <div className="loading-progress"><span /></div>
      <div className="loading-caption"><span>LOCATION & ROUTE CHECK</span><span>PLEASE WAIT</span></div>
    </section>
  );
}

export default function App() {
  const [form, setForm] = useState(initial);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showTrace, setShowTrace] = useState(true);

  const update = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
  const run = async () => {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const { data } = await axios.post(`${API}/api/plan`, form, { timeout: 90000 });
      setResult(data);
      setShowTrace(true);
    } catch (e) {
      setError(e.response?.data?.error || e.message || "Could not generate the plan.");
      if (e.response?.data?.trace?.length) setResult({ trace: e.response.data.trace });
    } finally {
      setLoading(false);
    }
  };

  const stopCount = result?.plan?.stops?.length || 0;
  const totalDuration = useMemo(
    () => result?.plan
      ? result.plan.totalTravelMinutes + result.plan.stops.reduce((sum, stop) => sum + stop.durationMinutes, 0)
      : 0,
    [result]
  );
  const dateLabel = useMemo(() => {
    if (!form.date) return "Choose a date";
    return new Intl.DateTimeFormat("en", {
      weekday: "long", month: "long", day: "numeric", year: "numeric"
    }).format(new Date(`${form.date}T12:00:00`));
  }, [form.date]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#" aria-label="WhatIf AI planner home">
            <span className="brand-mark"><Route size={20} strokeWidth={2.2} /></span>
            <span className="brand-name">whatif<span>.</span></span>
          </a>
          <div className="topbar-center">
            <span className="topbar-current"><CalendarDays size={15} /> Day planner</span>
          </div>
          <div className="topbar-note"><span className="status-dot" /> A calmer way to plan</div>
        </div>
      </header>

      <main className="page-wrap">
        <section className="page-intro">
          <div className="intro-copy">
            <div className="intro-eyebrow"><span className="eyebrow-rule" /> THINK AHEAD. LEAVE ROOM FOR LIFE.</div>
            <h1>Make a day<br className="mobile-break" /> of it<span className="title-period">.</span></h1>
            <p>Shape the day around what matters. We’ll help you find a route that makes room for all of it.</p>
          </div>
          <div className="date-stamp">
            <span className="date-stamp-label">PLANNING FOR</span>
            <span className="date-stamp-date">{dateLabel}</span>
          </div>
        </section>

        <div className="workspace-grid">
          <section className="planner-panel" aria-labelledby="planner-title">
            <div className="panel-heading">
              <div>
                <span className="section-kicker">THE BRIEF <span>01 / 02</span></span>
                <h2 id="planner-title">What’s on your mind?</h2>
                <p>Start with the shape of the day. Fine-tune the details as you go.</p>
              </div>
              <span className="panel-heading-icon"><Compass size={20} /></span>
            </div>

            <div className="planner-form">
              <Field label="THE BIG PICTURE">
                <textarea
                  className="field-control field-textarea"
                  value={form.goal}
                  onChange={event => update("goal", event.target.value)}
                  aria-label="What do you want to achieve?"
                />
              </Field>

              <Field
                label="WHERE THE DAY BEGINS"
                hint="A neighbourhood or full address helps us find the right route."
              >
                <div className="input-with-icon">
                  <MapPin size={17} aria-hidden="true" />
                  <input
                    className="field-control"
                    value={form.startLocation}
                    onChange={event => update("startLocation", event.target.value)}
                    aria-label="Starting location"
                  />
                </div>
              </Field>

              <div className="form-grid form-grid--date">
                <Field label="DATE">
                  <div className="input-with-icon">
                    <CalendarDays size={16} aria-hidden="true" />
                    <input
                      type="date"
                      className="field-control"
                      value={form.date}
                      onChange={event => update("date", event.target.value)}
                      aria-label="Date"
                    />
                  </div>
                </Field>
                <Field label="WHAT MATTERS MOST">
                  <select
                    className="field-control field-select"
                    value={form.priority}
                    onChange={event => update("priority", event.target.value)}
                    aria-label="Priority"
                  >
                    <option value="min_travel">Less time in transit</option>
                    <option value="finish_early">Wrap up earlier</option>
                    <option value="balanced">A balanced day</option>
                  </select>
                </Field>
              </div>

              <div className="time-window">
                <div className="time-window-heading">
                  <span className="field-label">YOUR TIME WINDOW</span>
                  <span className="time-window-icon"><Clock3 size={15} /></span>
                </div>
                <div className="form-grid form-grid--time">
                  <Field label="START">
                    <input
                      type="time"
                      className="field-control"
                      value={form.startTime}
                      onChange={event => update("startTime", event.target.value)}
                      aria-label="Start time"
                    />
                  </Field>
                  <div className="time-divider" aria-hidden="true"><ArrowRight size={15} /></div>
                  <Field label="FINISH BY">
                    <input
                      type="time"
                      className="field-control"
                      value={form.endTime}
                      onChange={event => update("endTime", event.target.value)}
                      aria-label="Finish by"
                    />
                  </Field>
                </div>
              </div>

              <Field
                label="THE STOPS"
                hint="One per line · Activity | venue or address | minutes"
              >
                <textarea
                  className="field-control field-textarea field-textarea--stops"
                  value={form.activitiesText}
                  onChange={event => update("activitiesText", event.target.value)}
                  aria-label="Activities and venues"
                />
              </Field>

              <button type="button" onClick={run} disabled={loading} className="plan-button">
                {loading
                  ? <><RefreshCw size={17} className="spin" /> Working on your route…</>
                  : <><WandSparkles size={17} /> Find my best day <ArrowRight size={17} className="button-arrow" /></>}
              </button>
              <div className="privacy-note"><ShieldCheck size={14} /><span>Nothing is booked or shared with a provider.</span></div>
            </div>
          </section>

          <section className="results-column" aria-label="Your itinerary">
            {!result && !loading && <EmptyWorkspace />}
            {loading && <LoadingWorkspace />}

            {error && (
              <div className="error-banner" role="alert">
                <span className="error-icon"><TriangleAlert size={18} /></span>
                <div><strong>We couldn’t map this day.</strong><p>{error}</p></div>
              </div>
            )}

            {result?.plan && (
              <>
                <div className="result-topline">
                  <div><span className="section-kicker">THE ROUTE, RECONSIDERED</span><p>{result.date || form.date} <span>·</span> {result.startLocation || form.startLocation}</p></div>
                  <span className="feasible-badge"><CheckCircle2 size={15} /> FITS YOUR DAY</span>
                </div>

                <div className="stats-strip">
                  <Stat icon={Route} label="ON THE ROAD" value={`${result.plan.totalTravelMinutes} min`} note="estimated driving" />
                  <Stat icon={MapPin} label="YOUR STOPS" value={stopCount} note="places in this plan" />
                  <Stat icon={Clock3} label="DAY WRAPS" value={result.plan.finishTime} note={`${result.plan.slackMinutes} min to spare`} />
                </div>

                <article className="itinerary-card">
                  <div className="itinerary-heading">
                    <div className="itinerary-heading-copy">
                      <span className="section-kicker">YOUR RECOMMENDED ROUTE</span>
                      <h2>{result.recommendation?.title || "Your itinerary"}</h2>
                    </div>
                    <span className="itinerary-mark"><Route size={19} /></span>
                  </div>
                  <p className="recommendation-copy">{result.recommendation?.explanation}</p>

                  <div className="itinerary-stops">
                    {result.plan.stops.map((stop, index) => (
                      <article className="stop-row" key={stop.activityId}>
                        <div className="stop-rail" aria-hidden="true">
                          <span className="stop-number">{String(index + 1).padStart(2, "0")}</span>
                          {index !== result.plan.stops.length - 1 && <span className="stop-line" />}
                        </div>
                        <div className="stop-card">
                          <div className="stop-topline">
                            <div className="stop-title-group">
                              <span className="stop-overline">STOP {String(index + 1).padStart(2, "0")}</span>
                              <h3>{stop.name}</h3>
                            </div>
                            <div className="stop-time">{stop.arrival}<span>–</span>{stop.departure}</div>
                          </div>
                          <div className="stop-location"><MapPin size={14} aria-hidden="true" /><span>{stop.location}</span></div>
                          <div className="stop-details">
                            <span><Route size={13} /> {stop.travelMinutes} min drive</span>
                            <span>{stop.distanceKm} km away</span>
                            <span>{stop.durationMinutes} min here</span>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>

                  <div className="day-summary">
                    <div><span className="summary-label">TIME COMMITTED</span><strong>{totalDuration} <small>min</small></strong></div>
                    <div><span className="summary-label">ROOM BEFORE DEADLINE</span><strong>{result.plan.slackMinutes} <small>min</small></strong></div>
                  </div>
                </article>

                {result.alternatives?.length > 1 && (
                  <section className="alternatives-section">
                    <div className="section-heading-row">
                      <div><span className="section-kicker">A FEW OTHER WAYS</span><h2>Different routes, same day.</h2></div>
                      <span className="alternatives-count">{result.alternatives.length - 1} options</span>
                    </div>
                    <div className="alternative-list">
                      {result.alternatives.slice(1).map((alternative, index) => (
                        <div className="alternative-row" key={index}>
                          <div className="alternative-order"><span>{String(index + 2).padStart(2, "0")}</span><p>{alternative.stops.map(stop => stop.name).join(" → ")}</p></div>
                          <span className="alternative-time">{alternative.totalTravelMinutes} min drive</span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className="assurance-panel">
                  <div className="assurance-icon"><ShieldCheck size={19} /></div>
                  <div className="assurance-copy">
                    <span className="section-kicker">YOU’RE IN CONTROL</span>
                    <h2>Ready to review. Not booked.</h2>
                    <p>{result.approval?.message}</p>
                    <div className="availability-note">{result.availability?.message}</div>
                    <span className="assurance-footnote">Route durations are estimates, not live traffic guarantees. Activity time: {totalDuration} minutes.</span>
                  </div>
                </section>
              </>
            )}

            {result?.trace?.length > 0 && (
              <section className="trace-section">
                <button
                  type="button"
                  onClick={() => setShowTrace(value => !value)}
                  className="trace-section-toggle"
                  aria-expanded={showTrace}
                >
                  <span className="trace-title-mark"><Activity size={17} /></span>
                  <span className="trace-heading-copy"><span className="section-kicker">UNDER THE HOOD</span><strong>Planning notes</strong></span>
                  <span className="trace-count">{result.trace.length} steps</span>
                  {showTrace ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {showTrace && <div className="trace-list">{result.trace.map((item, index) => <TraceItem key={item.id || index} item={item} index={index} />)}</div>}
              </section>
            )}

            {result?.warnings?.length > 0 && (
              <div className="limitations-note">
                <TriangleAlert size={16} />
                <div><strong>A note before you go</strong><ul>{result.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul></div>
              </div>
            )}
          </section>
        </div>

        <footer className="page-footer">
          <span>WHATIF <span className="footer-dot">·</span> SMART DAY PLANNER</span>
          <span>Make a plan. Keep the day yours.</span>
        </footer>
      </main>
    </div>
  );
}
