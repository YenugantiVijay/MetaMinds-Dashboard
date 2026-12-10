import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Search,
  X,
} from "lucide-react";
import { api, durationLabel, formatDate, formatTime } from "../../services/api";
import { LoadingState } from "../../components/ui/LoadingState";
import { StatusPill } from "../../components/ui/StatusPill";
import { UserAvatar } from "../../components/ui/UserAvatar";

type DetailEmployee = {
  id: number;
  employeeId: string;
  name: string;
  role: string;
  employmentType: "employee" | "intern";
  position: string;
  department: string | null;
  team: string | null;
  photoUrl: string | null;
  phone: string | null;
};

type DetailStats = {
  dayOff: number;
  lateClockIn: number;
  lateClockOut: number;
  noClockOut: number;
  offTimeQuotaMinutes: number;
  absent: number;
};

type DetailDay = {
  date: string;
  status: "upcoming" | "day_off" | "absent" | "no_clock_out" | "late" | "present";
  policyReason: string;
  holidayName: string | null;
  clockIn: string | null;
  clockOut: string | null;
  durationMinutes: number | null;
  timeline: {
    workingMinutes: number;
    breakMinutes: number;
    overtimeMinutes: number;
    lateMinutes: number;
    dayOffMinutes: number;
  };
};

type DetailResponse = {
  employee: DetailEmployee;
  timezone: string;
  scheduledStart: string;
  scheduledEnd: string;
  month: string;
  today: string;
  previousEmployeeId: number | null;
  nextEmployeeId: number | null;
  employeeIndex: number;
  visibleEmployeeCount: number;
  stats: { current: DetailStats; previous: DetailStats };
  days: DetailDay[];
};

function roleLabel(employee: DetailEmployee) {
  if (employee.employmentType === "intern") return "Intern";
  if (employee.role === "team_lead") return "Team Lead";
  if (employee.role === "hr") return "HR";
  if (employee.role === "ceo") return "CEO";
  return "Employee";
}

function comparisonParts(current: number, previous: number, minutes = false) {
  const difference = current - previous;
  const formatted = minutes
    ? durationLabel(Math.abs(difference))
    : String(Math.abs(difference));
  if (difference > 0) {
    return { prefix: `+ ${formatted}`, suffix: "vs last month", tone: "pos" as const };
  }
  if (difference < 0) {
    return { prefix: `– ${formatted}`, suffix: "vs last month", tone: "neg" as const };
  }
  return { prefix: minutes ? "0m" : "0", suffix: "vs last month", tone: "zero" as const };
}

function formatMonthLabel(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function formatDayLabel(date: string, today: string) {
  if (date === today) return "Today";
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

function Timeline({ day, timezone }: { day: DetailDay; timezone: string }) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const axisLabels = ["09:00", "11:00", "13:00", "15:00", "17:00", "19:00", "21:00", "23:59"];

  const segments = [
    { key: "late", label: "Late", value: day.timeline.lateMinutes, className: "img4-seg-late" },
    { key: "working", label: "Working time", value: day.timeline.workingMinutes, className: "img4-seg-working" },
    { key: "break", label: "Break", value: day.timeline.breakMinutes, className: "img4-seg-break" },
    { key: "overtime", label: "Over time", value: day.timeline.overtimeMinutes, className: "img4-seg-overtime" },
    { key: "day-off", label: "Day off", value: day.timeline.dayOffMinutes, className: "img4-seg-dayoff" },
  ];

  // Map segments onto a 15-hour axis (09:00 to 24:00 = 900 minutes) so bars align with the hourly ticks
  const axisMinutes = 15 * 60;
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const scaleTotal = Math.max(axisMinutes, total);

  return (
    <div className="img4-timeline-wrap">
      <div className="img4-axis-row" aria-hidden="true">
        {axisLabels.map((lbl) => (
          <span key={lbl}>{lbl}</span>
        ))}
      </div>
      <div
        className="img4-timeline-track"
        role="img"
        aria-label={segments.map((segment) => `${segment.label}: ${durationLabel(segment.value)}`).join(", ")}
      >
        {segments.map((segment) =>
          segment.value > 0 ? (
            <div
              key={segment.key}
              className={`img4-segment ${segment.className}`}
              style={{ width: `${Math.max(4, (segment.value / scaleTotal) * 100)}%` }}
              onMouseEnter={() => setHoveredKey(segment.key)}
              onMouseLeave={() => setHoveredKey(null)}
              title={`${segment.label}: ${durationLabel(segment.value)}`}
            >
              <span className="img4-segment-text">{segment.label}</span>
              {hoveredKey === segment.key && (
                <div className="img4-tooltip" role="tooltip">
                  <strong>{segment.label}</strong>
                  <span>
                    {day.clockIn ? `${formatTime(day.clockIn, timezone)} – ${day.clockOut ? formatTime(day.clockOut, timezone) : "Now"}` : day.date} ({durationLabel(segment.value)})
                  </span>
                </div>
              )}
            </div>
          ) : null
        )}
      </div>
    </div>
  );
}

export function EmployeeAttendanceDetail({
  employeeId,
  onClose,
  onEmployeeChange,
}: {
  employeeId: number;
  onClose: () => void;
  onEmployeeChange: (employeeId: number) => void;
}) {
  const [detail, setDetail] = useState<DetailResponse | null>(null);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [showDetails, setShowDetails] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setDetail(null);
    try {
      const response = await api<DetailResponse>(`/api/employees/${employeeId}/attendance?month=${month}`);
      setDetail(response);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Attendance details could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [employeeId, month]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredDays = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (detail?.days ?? []).filter((day) => {
      const matchesStatus = status === "all" || day.status === status;
      const matchesSearch = !query || `${formatDate(day.date)} ${day.status} ${day.policyReason} ${day.holidayName ?? ""}`.toLowerCase().includes(query);
      return matchesStatus && matchesSearch;
    });
  }, [detail?.days, search, status]);

  function shiftMonth(offset: number) {
    const [year, monthNumber] = month.split("-").map(Number);
    const shifted = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
    setMonth(shifted.toISOString().slice(0, 7));
  }

  const statCards = detail ? [
    { label: "Day off", current: detail.stats.current.dayOff, previous: detail.stats.previous.dayOff, minutes: false },
    { label: "Late clock-in", current: detail.stats.current.lateClockIn, previous: detail.stats.previous.lateClockIn, minutes: false },
    { label: "Late clock-out", current: detail.stats.current.lateClockOut, previous: detail.stats.previous.lateClockOut, minutes: false },
    { label: "No clock-out", current: detail.stats.current.noClockOut, previous: detail.stats.previous.noClockOut, minutes: false },
    { label: "Off time quota", current: detail.stats.current.offTimeQuotaMinutes, previous: detail.stats.previous.offTimeQuotaMinutes, minutes: true },
    { label: "Absent", current: detail.stats.current.absent, previous: detail.stats.previous.absent, minutes: false },
  ] : [];

  return (
    <div className="modal-backdrop employee-attendance-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="employee-attendance-panel img4-panel" role="dialog" aria-modal="true" aria-labelledby="employee-attendance-title">
        <div className="img4-topbar">
          <div className="img4-pager">
            <button
              type="button"
              className="img4-circle-btn"
              disabled={!detail?.previousEmployeeId}
              onClick={() => detail?.previousEmployeeId && onEmployeeChange(detail.previousEmployeeId)}
              aria-label="Previous employee"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className="img4-circle-btn"
              disabled={!detail?.nextEmployeeId}
              onClick={() => detail?.nextEmployeeId && onEmployeeChange(detail.nextEmployeeId)}
              aria-label="Next employee"
            >
              <ChevronRight size={16} />
            </button>
            <span className="img4-pager-text">
              {detail ? `${detail.employeeIndex} out of ${detail.visibleEmployeeCount}` : "Loading…"}
            </span>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close attendance detail">
            <X size={20} />
          </button>
        </div>

        <header className="img4-header">
          <div className="img4-identity">
            <UserAvatar
              user={{ name: detail?.employee.name ?? "Employee", photoUrl: detail?.employee.photoUrl }}
              className="img4-avatar"
            />
            <div className="img4-identity-copy">
              <h2 id="employee-attendance-title">{detail?.employee.name ?? "Loading employee…"}</h2>
              <div className="img4-meta-grid">
                <div>
                  <small>Role</small>
                  <strong>{detail ? (detail.employee.position || roleLabel(detail.employee)) : "—"}</strong>
                </div>
                <div>
                  <small>Employee ID</small>
                  <strong>#{detail?.employee.employeeId ?? "—"}</strong>
                </div>
                <div>
                  <small>Phone Number</small>
                  <span className="img4-phone-pill">{detail?.employee.phone || "Not set"}</span>
                </div>
              </div>
            </div>
          </div>
          <div className="img4-header-actions">
            <button
              type="button"
              className="img4-btn-outline"
              onClick={() => setShowDetails((prev) => !prev)}
            >
              {showDetails ? "Hide Details" : "View Details"}
            </button>
            <button
              type="button"
              className="img4-btn-primary"
              onClick={() => void load()}
              title="Refresh attendance log"
            >
              <CalendarPlus size={15} /> Refresh Attendance
            </button>
            <div className="img4-more-wrap">
              <button
                type="button"
                className="img4-btn-icon"
                aria-label="More options"
                onClick={() => setMoreOpen((prev) => !prev)}
              >
                <MoreHorizontal size={16} />
              </button>
              {moreOpen && (
                <div className="img4-more-menu">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDetails((prev) => !prev);
                      setMoreOpen(false);
                    }}
                  >
                    {showDetails ? "Hide employee details" : "Show employee details"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void load();
                      setMoreOpen(false);
                    }}
                  >
                    Reload month data
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onClose();
                    }}
                  >
                    Close panel
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {showDetails && detail && (
          <div className="img4-details-drawer">
            <div><small>Department</small><strong>{detail.employee.department || "Unassigned"}</strong></div>
            <div><small>Team</small><strong>{detail.employee.team || "Unassigned"}</strong></div>
            <div><small>Employment Type</small><strong style={{ textTransform: "capitalize" }}>{detail.employee.employmentType}</strong></div>
            <div><small>Scheduled Shift</small><strong>{detail.scheduledStart} – {detail.scheduledEnd} ({detail.timezone})</strong></div>
          </div>
        )}

        {loading ? <LoadingState /> : error ? (
          <div className="form-error-banner" role="alert">{error}</div>
        ) : detail ? (
          <>
            <div className="img4-kpi-strip">
              {statCards.map((card) => {
                const delta = comparisonParts(card.current, card.previous, card.minutes);
                return (
                  <article className="img4-kpi-cell" key={card.label}>
                    <span className="img4-kpi-label">{card.label}</span>
                    <strong className="img4-kpi-value">
                      {card.minutes ? durationLabel(card.current) : card.current}
                    </strong>
                    <small className="img4-kpi-delta">
                      <span className={`img4-delta-${delta.tone}`}>{delta.prefix}</span>{" "}
                      <span>{delta.suffix}</span>
                    </small>
                  </article>
                );
              })}
            </div>

            <div className="img4-controls-bar">
              <div className="img4-month-nav">
                <h3>{formatMonthLabel(month)}</h3>
                <div className="img4-month-arrows">
                  <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                    <ChevronLeft size={15} />
                  </button>
                  <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month">
                    <ChevronRight size={15} />
                  </button>
                </div>
                <label className="img4-month-input-wrap" title="Pick month">
                  <CalendarDays size={14} />
                  <input
                    type="month"
                    aria-label="Attendance month"
                    value={month}
                    onChange={(event) => setMonth(event.target.value || detail?.month || new Date().toISOString().slice(0, 7))}
                  />
                </label>
              </div>
              <div className="img4-filter-controls">
                <label className="att-search-pill">
                  <Search size={14} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search"
                  />
                </label>
                <label className="att-filter-pill">
                  <select aria-label="Filter status" value={status} onChange={(event) => setStatus(event.target.value)}>
                    <option value="all">All Status</option>
                    <option value="present">Present</option>
                    <option value="late">Late</option>
                    <option value="no_clock_out">No clock-out</option>
                    <option value="day_off">Day off</option>
                    <option value="absent">Absent</option>
                    <option value="upcoming">Upcoming</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="img4-day-list">
              {filteredDays.length ? filteredDays.map((day) => (
                <article className="img4-day-card" key={day.date}>
                  <div className="img4-day-card-head">
                    <div className="img4-day-title">
                      <strong>{formatDayLabel(day.date, detail.today)}</strong>
                      <span>
                        {formatDate(day.date)} · {day.holidayName || (day.policyReason === "sunday" ? "Sunday weekly off" : day.policyReason === "second_saturday" ? "Second Saturday" : "Scheduled workday")}
                      </span>
                    </div>
                    <StatusPill status={day.status} />
                  </div>
                  <div className="img4-day-card-body">
                    <div className="img4-clock-col">
                      <small>Clock-in</small>
                      <strong>{day.clockIn ? formatTime(day.clockIn, detail.timezone) : "—"}</strong>
                    </div>
                    <Timeline day={day} timezone={detail.timezone} />
                    <div className="img4-clock-col">
                      <small>Clock-out</small>
                      <strong>{day.clockOut ? formatTime(day.clockOut, detail.timezone) : "—"}</strong>
                    </div>
                    <div className="img4-clock-col">
                      <small>Duration</small>
                      <strong>{day.durationMinutes !== null ? durationLabel(day.durationMinutes) : "—"}</strong>
                    </div>
                  </div>
                </article>
              )) : (
                <div className="attendance-day-empty">No days match this month, search, and status filter.</div>
              )}
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}
