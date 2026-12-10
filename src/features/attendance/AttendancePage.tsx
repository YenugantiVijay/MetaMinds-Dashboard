import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Clock3,
  FileText,
  Filter,
  LayoutGrid,
  Palmtree,
  Search,
  ShieldCheck,
  Table2,
} from "lucide-react";
import type { Attendance, Leave, NotifyFn, User } from "../../types";
import { api, durationLabel, formatDate, formatTime } from "../../services/api";
import { EmptyState } from "../../components/ui/EmptyState";
import { LoadingState } from "../../components/ui/LoadingState";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusPill } from "../../components/ui/StatusPill";
import { UserAvatar } from "../../components/ui/UserAvatar";
import { StatCard } from "../dashboard/StatCard";
import { DailyWorkReportsView } from "./DailyWorkReportsView";

export interface AttendancePageProps {
  user: User;
  notify: NotifyFn;
}

type DirectoryEmployee = {
  id: number;
  employeeId: string;
  name: string;
  position?: string | null;
  department?: string | null;
  photoUrl?: string | null;
};

type TimelineFilter = "all" | "complete" | "in_progress" | "partial" | "leave" | "exception";

function isSecondSaturday(date: Date): boolean {
  if (date.getDay() !== 6) return false;
  const day = date.getDate();
  return day >= 8 && day <= 14;
}

function getMonthDays(monthStr: string) {
  const [yStr, mStr] = monthStr.split("-");
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    return [];
  }
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  const days: Array<{
    date: string;
    dayNum: number;
    weekday: string;
    isOff: boolean;
  }> = [];
  for (let d = 1; d <= totalDays; d += 1) {
    const dt = new Date(year, monthIndex, d);
    const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const weekday = dt.toLocaleDateString("en-US", { weekday: "short" });
    const isOff = dt.getDay() === 0 || isSecondSaturday(dt);
    days.push({ date: iso, dayNum: d, weekday, isOff });
  }
  return days;
}

export function AttendancePage({ user, notify }: AttendancePageProps) {
  const [activeTab, setActiveTab] = useState<"attendance" | "reports">("attendance");
  const [viewMode, setViewMode] = useState<"board" | "table">("board");
  const [rows, setRows] = useState<Attendance[]>([]);
  const [employees, setEmployees] = useState<DirectoryEmployee[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [month, setMonth] = useState("");
  const [todayDate, setTodayDate] = useState("");
  const [expectedMinutes, setExpectedMinutes] = useState<number | null>(null);
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<TimelineFilter>("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const policy = await api<{ expectedWorkingMinutes: number | null; timezone: string; today: string }>(
        "/api/policy"
      );
      const selectedMonth = month || policy.today.slice(0, 7);
      if (!month) setMonth(selectedMonth);
      setTodayDate(policy.today);

      const [records, empList, leaveList] = await Promise.all([
        api<Attendance[]>(`/api/attendance?month=${selectedMonth}`),
        user.role !== "employee"
          ? api<DirectoryEmployee[]>("/api/employees").catch(() => [])
          : Promise.resolve([]),
        api<Leave[]>("/api/leave").catch(() => []),
      ]);

      setRows(records);
      setEmployees(empList);
      setLeaves(leaveList);
      setExpectedMinutes(policy.expectedWorkingMinutes);
      setTimezone(policy.timezone);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not load attendance.", "error");
    } finally {
      setLoading(false);
    }
  }, [month, notify, user.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalMinutes = rows.reduce((sum, row) => sum + (row.workedMinutes ?? 0), 0);
  const expectedLabel = expectedMinutes ? `${(expectedMinutes / 60).toLocaleString("en-IN")}h` : "Not configured";
  const monthDays = useMemo(() => getMonthDays(month), [month]);

  const boardPeople = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        employeeId: string;
        subtitle: string;
        photoUrl?: string | null;
        attendanceByDate: Map<string, Attendance>;
        leaves: Leave[];
      }
    >();

    if (user.role === "employee") {
      const key = user.employeeId || String(user.id);
      map.set(key, {
        key,
        name: user.name,
        employeeId: user.employeeId || "Self",
        subtitle: user.position || user.department || "Employee",
        photoUrl: user.photoUrl,
        attendanceByDate: new Map(),
        leaves: [],
      });
    } else {
      for (const emp of employees) {
        const key = emp.employeeId || String(emp.id);
        map.set(key, {
          key,
          name: emp.name,
          employeeId: emp.employeeId,
          subtitle: emp.position || emp.department || emp.employeeId,
          photoUrl: emp.photoUrl,
          attendanceByDate: new Map(),
          leaves: [],
        });
      }
    }

    for (const row of rows) {
      const key = row.employeeId || (user.role === "employee" ? user.employeeId || String(user.id) : row.name || "unknown");
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: row.name || user.name,
          employeeId: row.employeeId || user.employeeId || "",
          subtitle: row.employeeId || "Employee",
          photoUrl: row.photoUrl,
          attendanceByDate: new Map(),
          leaves: [],
        });
      }
      const person = map.get(key)!;
      if (!person.photoUrl && row.photoUrl) person.photoUrl = row.photoUrl;
      person.attendanceByDate.set(row.date, row);
    }

    for (const lv of leaves) {
      if (lv.status === "rejected" || lv.status === "cancelled") continue;
      const key = lv.employeeId || (user.role === "employee" ? user.employeeId || String(user.id) : "");
      if (key && map.has(key)) {
        map.get(key)!.leaves.push(lv);
      }
    }

    const q = searchQuery.trim().toLowerCase();
    return Array.from(map.values()).filter((person) => {
      if (q && !person.name.toLowerCase().includes(q) && !person.employeeId.toLowerCase().includes(q) && !person.subtitle.toLowerCase().includes(q)) {
        return false;
      }
      if (statusFilter === "all") return true;
      if (statusFilter === "leave") return person.leaves.length > 0;
      const records = Array.from(person.attendanceByDate.values());
      if (statusFilter === "in_progress") return records.some((r) => r.workedMinutes === null);
      if (statusFilter === "exception") return records.some((r) => Boolean(r.exceptionStatus));
      if (statusFilter === "complete") {
        return records.some((r) => expectedMinutes && r.workedMinutes !== null && r.workedMinutes >= expectedMinutes);
      }
      if (statusFilter === "partial") {
        return records.some((r) => expectedMinutes && r.workedMinutes !== null && r.workedMinutes < expectedMinutes);
      }
      return true;
    });
  }, [employees, expectedMinutes, leaves, rows, searchQuery, statusFilter, user]);

  const filteredTableRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((row) => {
      if (q && !(row.name || "").toLowerCase().includes(q) && !(row.employeeId || "").toLowerCase().includes(q)) {
        return false;
      }
      if (statusFilter === "all") return true;
      if (statusFilter === "in_progress") return row.workedMinutes === null;
      if (statusFilter === "exception") return Boolean(row.exceptionStatus);
      if (statusFilter === "complete") return Boolean(expectedMinutes && row.workedMinutes !== null && row.workedMinutes >= expectedMinutes);
      if (statusFilter === "partial") return Boolean(expectedMinutes && row.workedMinutes !== null && row.workedMinutes < expectedMinutes);
      return true;
    });
  }, [expectedMinutes, rows, searchQuery, statusFilter]);

  return (
    <div className="page-content">
      <PageHeader
        title="Attendance & Reporting"
        subtitle="Server-recorded work hours, daily work reports, and attendance exceptions."
        action={
          activeTab === "attendance" ? (
            <label className="date-chip month-picker">
              <CalendarDays size={15} />
              <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
            </label>
          ) : undefined
        }
      />

      <div className="tab-pill-group" role="tablist" aria-label="Attendance sections" style={{ marginBottom: "20px" }}>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "attendance"}
          className={`tab-pill-btn ${activeTab === "attendance" ? "tab-pill-active" : ""}`}
          onClick={() => setActiveTab("attendance")}
        >
          <Clock3 size={16} /> Attendance Board
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "reports"}
          className={`tab-pill-btn ${activeTab === "reports" ? "tab-pill-active" : ""}`}
          onClick={() => setActiveTab("reports")}
        >
          <FileText size={16} /> Daily Work Reports
        </button>
      </div>

      {activeTab === "reports" ? (
        <DailyWorkReportsView user={user} notify={notify} timezone={timezone} />
      ) : (
        <>
          <div className="stats-grid stats-three">
            <StatCard
              label="Recorded days"
              value={rows.length}
              detail="For selected month"
              icon={<CalendarDays size={20} />}
              tone="tone-blue"
            />
            <StatCard
              label="Recorded hours"
              value={`${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`}
              detail="Checked-out days only"
              icon={<Clock3 size={20} />}
              tone="tone-green"
            />
            <StatCard
              label="Expected hours"
              value={expectedLabel}
              detail={expectedMinutes ? "Configured paid hours per day" : "Confirm paid hours and breaks"}
              icon={<CircleHelp size={20} />}
              tone="tone-amber"
            />
          </div>

          <section className="panel attendance-calendar-panel">
            <div className="att-board-toolbar">
              <div className="att-board-heading">
                <h2>Attendance &amp; Planned Absences</h2>
                <span className="att-count-badge">{boardPeople.length} {boardPeople.length === 1 ? "person" : "people"}</span>
              </div>
              <div className="att-board-controls">
                <label className="att-search-pill">
                  <Search size={14} />
                  <input
                    type="search"
                    placeholder="Search employee..."
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </label>
                <label className="att-filter-pill">
                  <Filter size={14} />
                  <select
                    aria-label="Filter attendance status"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value as TimelineFilter)}
                  >
                    <option value="all">All statuses</option>
                    <option value="complete">Complete</option>
                    <option value="in_progress">In progress</option>
                    <option value="partial">Partial</option>
                    <option value="leave">On leave</option>
                    <option value="exception">Exceptions</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="att-view-btn"
                  onClick={() => setViewMode((prev) => (prev === "board" ? "table" : "board"))}
                >
                  {viewMode === "board" ? (
                    <>
                      <Table2 size={14} /> Table view
                    </>
                  ) : (
                    <>
                      <LayoutGrid size={14} /> Timeline view
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="legend-row" style={{ marginBottom: "14px" }}>
              <span><i className="legend-dot dot-green" />Complete</span>
              <span><i className="legend-dot dot-blue" />In progress / Partial</span>
              <span><i className="legend-dot dot-purple" />Approved leave</span>
              <span><i className="legend-dot dot-amber" />Pending / Exception</span>
              <span><i className="legend-dot dot-gray" />Holiday / weekly off</span>
            </div>

            {loading ? (
              <LoadingState />
            ) : viewMode === "board" ? (
              boardPeople.length && monthDays.length ? (
                <div className="att-timeline-scroll">
                  <div
                    className="att-timeline-grid"
                    style={{
                      gridTemplateColumns: `220px repeat(${monthDays.length}, minmax(74px, 1fr))`,
                    }}
                  >
                    <div className="att-timeline-corner">Employees</div>
                    {monthDays.map((day) => {
                      const isToday = day.date === todayDate;
                      return (
                        <div
                          key={day.date}
                          className={`att-day-header ${isToday ? "is-today" : ""} ${day.isOff ? "is-off" : ""}`}
                        >
                          <span>{day.weekday}</span>
                          <strong>{day.dayNum}</strong>
                        </div>
                      );
                    })}

                    {boardPeople.map((person) => (
                      <div key={person.key} className="att-timeline-row-group">
                        <div className="att-person-sticky">
                          <UserAvatar
                            user={{ name: person.name, photoUrl: person.photoUrl }}
                            className="att-person-avatar"
                          />
                          <div className="att-person-meta">
                            <strong>{person.name}</strong>
                            <small>{person.subtitle}</small>
                          </div>
                        </div>

                        {monthDays.map((day) => {
                          const isToday = day.date === todayDate;
                          const record = person.attendanceByDate.get(day.date);
                          const leave = person.leaves.find(
                            (lv) => day.date >= lv.startDate && day.date <= lv.endDate
                          );

                          let pillClass = "";
                          let pillText = "";
                          let pillBadge = "";
                          let tooltip = `${person.name} · ${formatDate(day.date)}`;

                          if (record) {
                            const pct =
                              expectedMinutes && record.workedMinutes !== null
                                ? Math.min(100, Math.round((record.workedMinutes / expectedMinutes) * 100))
                                : null;
                            if (record.exceptionStatus) {
                              pillClass = "att-pill-amber";
                              pillText = record.workedMinutes !== null ? durationLabel(record.workedMinutes) : "Exception";
                              pillBadge = "Review";
                            } else if (record.workedMinutes === null) {
                              pillClass = "att-pill-blue";
                              pillText = "Active";
                              pillBadge = formatTime(record.checkIn, timezone);
                            } else if (pct !== null && pct >= 100) {
                              pillClass = "att-pill-green";
                              pillText = durationLabel(record.workedMinutes);
                            } else {
                              pillClass = "att-pill-sky";
                              pillText = durationLabel(record.workedMinutes);
                            }
                            tooltip = `${person.name} · ${formatDate(day.date)}\nCheck-in: ${formatTime(record.checkIn, timezone)} | Check-out: ${formatTime(record.checkOut, timezone)} | Hours: ${durationLabel(record.workedMinutes)}`;
                          } else if (leave) {
                            const approved = leave.status === "approved";
                            pillClass = approved ? "att-pill-purple" : "att-pill-pending";
                            pillText = leave.leaveType || "Leave";
                            pillBadge = approved ? "Approved" : "Pending";
                            tooltip = `${person.name} · ${leave.leaveType} (${leave.status})\n${formatDate(leave.startDate)} – ${formatDate(leave.endDate)}`;
                          }

                          return (
                            <div
                              key={`${person.key}-${day.date}`}
                              className={`att-day-cell ${day.isOff ? "is-off" : ""} ${isToday ? "is-today-col" : ""}`}
                              title={tooltip}
                            >
                              {isToday && <span className="att-today-line" aria-hidden="true" />}
                              {pillClass && (
                                <div className={`att-event-pill ${pillClass}`}>
                                  {leave && !record ? (
                                    <Palmtree size={12} />
                                  ) : pillClass === "att-pill-green" ? (
                                    <CheckCircle2 size={12} />
                                  ) : (
                                    <Clock3 size={12} />
                                  )}
                                  <span className="att-pill-label">{pillText}</span>
                                  {pillBadge && <span className="att-pill-badge">{pillBadge}</span>}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="No attendance records"
                  detail="Check-in records and planned leaves will appear on the timeline board for this month."
                  icon={<Clock3 size={22} />}
                />
              )
            ) : filteredTableRows.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {user.role !== "employee" && <th>Employee</th>}
                      <th>Date</th>
                      <th>Check in</th>
                      <th>Check out</th>
                      <th>Hours</th>
                      <th>Completion</th>
                      <th>Exception</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTableRows.map((row, index) => {
                      const percentage =
                        expectedMinutes && row.workedMinutes !== null
                          ? Math.min(100, Math.round((row.workedMinutes / expectedMinutes) * 100))
                          : null;
                      const status = percentage === null ? null : percentage >= 100 ? "complete" : "partial";
                      return (
                        <tr key={`${row.date}-${index}`}>
                          {user.role !== "employee" && (
                            <td>
                              <div className="employee-cell-with-avatar">
                                <UserAvatar
                                  user={{ name: row.name || "Employee", photoUrl: row.photoUrl }}
                                  className="table-avatar"
                                />
                                <div>
                                  <div>{row.name}</div>
                                  <small className="table-sub">{row.employeeId}</small>
                                </div>
                              </div>
                            </td>
                          )}
                          <td>{formatDate(row.date)}</td>
                          <td>{formatTime(row.checkIn, timezone)}</td>
                          <td>{formatTime(row.checkOut, timezone)}</td>
                          <td>{durationLabel(row.workedMinutes)}</td>
                          <td>
                            {row.workedMinutes === null ? (
                              <span className="muted-cell">In progress</span>
                            ) : status ? (
                              <div className="completion-cell">
                                <StatusPill status={status} />
                                <small>
                                  {percentage}% · {durationLabel(row.workedMinutes)}
                                </small>
                                {expectedMinutes && row.workedMinutes > expectedMinutes && (
                                  <small className="overtime-note">
                                    Overtime +{durationLabel(row.workedMinutes - expectedMinutes)}
                                  </small>
                                )}
                              </div>
                            ) : (
                              <span className="muted-cell">Policy not configured</span>
                            )}
                          </td>
                          <td>{row.exceptionStatus ? <StatusPill status={row.exceptionStatus} /> : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No attendance records"
                detail="Check-in records will be shown for this month. Company holidays and weekly offs are not marked absent."
                icon={<Clock3 size={22} />}
              />
            )}
          </section>
        </>
      )}
      <div className="notice notice-info">
        <ShieldCheck size={17} />
        <span>
          Work duration is calculated by the server. Approved breaks and overtime still require confirmed company
          policy. Overtime is not included in the displayed completion percentage.
        </span>
      </div>
    </div>
  );
}
