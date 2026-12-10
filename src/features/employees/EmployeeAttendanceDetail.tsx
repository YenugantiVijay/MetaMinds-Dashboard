import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Phone,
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

function comparisonLabel(current: number, previous: number, minutes = false) {
  const difference = current - previous;
  if (difference === 0) return "Same as last month";
  const formatted = minutes
    ? durationLabel(Math.abs(difference))
    : String(Math.abs(difference));
  return `${difference > 0 ? "+" : "-"}${formatted} vs last month`;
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

function Timeline({ day }: { day: DetailDay }) {
  const segments = [
    { key: "working", label: "Working time", value: day.timeline.workingMinutes, className: "timeline-working" },
    { key: "break", label: "Break", value: day.timeline.breakMinutes, className: "timeline-break" },
    { key: "overtime", label: "Overtime", value: day.timeline.overtimeMinutes, className: "timeline-overtime" },
    { key: "late", label: "Late", value: day.timeline.lateMinutes, className: "timeline-late" },
    { key: "day-off", label: "Day off", value: day.timeline.dayOffMinutes, className: "timeline-day-off" },
  ];
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  return (
    <div className="attendance-timeline" role="img" aria-label={segments.map((segment) => `${segment.label}: ${durationLabel(segment.value)}`).join(", ")}>
      {segments.map((segment) => segment.value > 0 && total > 0 ? (
        <span
          key={segment.key}
          className={`timeline-segment ${segment.className}`}
          style={{ width: `${(segment.value / total) * 100}%` }}
          title={`${segment.label}: ${durationLabel(segment.value)}`}
          data-tooltip={`${segment.label}: ${durationLabel(segment.value)}`}
        >
          {(segment.key === "working" || segment.key === "break") && (
            <span className="timeline-segment-label">{segment.label}</span>
          )}
        </span>
      ) : null)}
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
    { label: "Off-time quota", current: detail.stats.current.offTimeQuotaMinutes, previous: detail.stats.previous.offTimeQuotaMinutes, minutes: true },
    { label: "Absent", current: detail.stats.current.absent, previous: detail.stats.previous.absent, minutes: false },
  ] : [];

  return (
    <div className="modal-backdrop employee-attendance-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="employee-attendance-panel" role="dialog" aria-modal="true" aria-labelledby="employee-attendance-title">
        <div className="employee-attendance-toolbar">
          <div>
            <p className="eyebrow">EMPLOYEE ATTENDANCE</p>
            <span>{detail ? `${detail.employeeIndex} of ${detail.visibleEmployeeCount}` : "Loading employees…"}</span>
          </div>
          <div className="employee-attendance-nav">
            <button
              className="icon-button"
              disabled={!detail?.previousEmployeeId}
              onClick={() => detail?.previousEmployeeId && onEmployeeChange(detail.previousEmployeeId)}
              aria-label="Previous employee"
            >
              <ChevronLeft size={19} />
            </button>
            <button
              className="icon-button"
              disabled={!detail?.nextEmployeeId}
              onClick={() => detail?.nextEmployeeId && onEmployeeChange(detail.nextEmployeeId)}
              aria-label="Next employee"
            >
              <ChevronRight size={19} />
            </button>
            <button className="icon-button" onClick={onClose} aria-label="Close attendance detail"><X size={20} /></button>
          </div>
        </div>
        <header className="employee-attendance-header">
          <div className="employee-attendance-identity">
            <UserAvatar user={{ name: detail?.employee.name ?? "Employee", photoUrl: detail?.employee.photoUrl }} className="employee-detail-avatar" />
            <div>
              <h2 id="employee-attendance-title">{detail?.employee.name ?? "Loading employee…"}</h2>
              <p>{detail ? `${roleLabel(detail.employee)} · ${detail.employee.position || "Position not set"}` : "Loading profile…"}</p>
              <div className="employee-detail-meta">
                <span><BriefcaseBusiness size={13} />{detail?.employee.employeeId ?? "—"}</span>
                <span><Phone size={13} />{detail?.employee.phone || "Phone not set"}</span>
              </div>
            </div>
          </div>
          <span className="employee-attendance-profile-label">Attendance profile</span>
        </header>

        {loading ? <LoadingState /> : error ? (
          <div className="form-error-banner" role="alert">{error}</div>
        ) : detail ? (
          <>
            <div className="employee-attendance-stats">
              {statCards.map((card) => (
                <article className="attendance-detail-stat" key={card.label}>
                  <span>{card.label}</span>
                  <strong>{card.minutes ? durationLabel(card.current) : card.current}</strong>
                  <small>{comparisonLabel(card.current, card.previous, card.minutes)}</small>
                </article>
              ))}
            </div>
            <div className="attendance-detail-controls">
              <div className="attendance-month-control">
                <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month">
                  <ChevronLeft size={16} />
                </button>
                <label>
                  <CalendarDays size={15} />
                  <span>Month</span>
                  <input
                    type="month"
                    aria-label="Attendance month"
                    value={month}
                    onChange={(event) => setMonth(event.target.value || detail?.month || new Date().toISOString().slice(0, 7))}
                  />
                  <strong>{formatMonthLabel(month)}</strong>
                </label>
                <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month">
                  <ChevronRight size={16} />
                </button>
              </div>
              <label className="search-box">
                <Search size={15} />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search dates or status" />
              </label>
              <label>
                <span>Status</span>
                <select value={status} onChange={(event) => setStatus(event.target.value)}>
                  <option value="all">All statuses</option>
                  <option value="present">Present</option>
                  <option value="late">Late</option>
                  <option value="no_clock_out">No clock-out</option>
                  <option value="day_off">Day off</option>
                  <option value="absent">Absent</option>
                  <option value="upcoming">Upcoming</option>
                </select>
              </label>
            </div>
            <div className="attendance-day-list">
              {filteredDays.length ? filteredDays.map((day) => (
                <article className="attendance-day-row" key={day.date}>
                  <div className="attendance-day-date">
                    <strong>{formatDayLabel(day.date, detail.today)}</strong>
                    <span>{formatDate(day.date)} · {day.holidayName || (day.policyReason === "sunday" ? "Sunday weekly off" : day.policyReason === "second_saturday" ? "Second Saturday" : "Scheduled workday")}</span>
                  </div>
                  <div className="attendance-day-timeline">
                    <Timeline day={day} />
                    <div className="attendance-timeline-legend">
                      <span><i className="timeline-key timeline-working" />Working</span>
                      <span><i className="timeline-key timeline-break" />Break</span>
                      <span><i className="timeline-key timeline-overtime" />Overtime</span>
                      <span><i className="timeline-key timeline-late" />Late</span>
                      <span><i className="timeline-key timeline-day-off" />Day off</span>
                    </div>
                  </div>
                  <div className="attendance-clock-values">
                    <span><small>Clock-in</small><strong>{formatTime(day.clockIn, detail.timezone)}</strong></span>
                    <span><small>Clock-out</small><strong>{formatTime(day.clockOut, detail.timezone)}</strong></span>
                    <span><small>Duration</small><strong>{durationLabel(day.durationMinutes)}</strong></span>
                  </div>
                  <StatusPill status={day.status} />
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
