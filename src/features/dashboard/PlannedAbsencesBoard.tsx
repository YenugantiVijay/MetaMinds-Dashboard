import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Filter,
  HeartPulse,
  LogOut,
  Palmtree,
} from "lucide-react";
import type { Dashboard, Leave, Section } from "../../types";
import { api, formatDate } from "../../services/api";
import { UserAvatar } from "../../components/ui/UserAvatar";

type ActivePerson = NonNullable<Dashboard["activePeople"]>[number];

export interface PlannedAbsencesBoardProps {
  people: ActivePerson[];
  today: string;
  onNavigate: (section: Section) => void;
}

type HolidayRow = {
  id: number;
  holidayDate: string;
  name: string;
  kind?: string;
};

function addDays(iso: string, offset: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return dt.toISOString().slice(0, 10);
}

function isOffDay(iso: string, holidayMap: Map<string, string>): { isOff: boolean; holidayName: string | null } {
  const holidayName = holidayMap.get(iso) ?? null;
  if (holidayName) return { isOff: true, holidayName };
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  if (day === 0) return { isOff: true, holidayName: "Sunday" };
  if (day === 6 && d >= 8 && d <= 14) return { isOff: true, holidayName: "Second Saturday" };
  return { isOff: false, holidayName: null };
}

function formatDayMeta(iso: string, holidayMap: Map<string, string>) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const { isOff, holidayName } = isOffDay(iso, holidayMap);
  return {
    weekday: dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    dayNum: d,
    isOff,
    holidayName,
  };
}

function formatWindowLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function leaveTone(leave: Leave): { cls: string; kind: "sick" | "vacation" | "paid" } {
  const type = (leave.leaveType || "").toLowerCase();
  if (leave.status === "pending") {
    return { cls: "pa-bar-pending", kind: type.includes("sick") ? "sick" : "paid" };
  }
  if (type.includes("sick")) return { cls: "pa-bar-pending", kind: "sick" };
  if (type.includes("annual") || type.includes("vacation")) return { cls: "pa-bar-green", kind: "vacation" };
  return { cls: "pa-bar-purple", kind: "paid" };
}

export function PlannedAbsencesBoard({ people, today, onNavigate }: PlannedAbsencesBoardProps) {
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [holidays, setHolidays] = useState<HolidayRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | "approved" | "pending">("all");
  const [windowOffset, setWindowOffset] = useState(-5);

  useEffect(() => {
    let active = true;
    Promise.all([
      api<Leave[]>("/api/leave").catch(() => []),
      api<HolidayRow[]>("/api/company-holidays").catch(() => []),
    ]).then(([leaveRows, holidayRows]) => {
      if (!active) return;
      setLeaves(leaveRows);
      setHolidays(holidayRows);
    });
    return () => {
      active = false;
    };
  }, []);

  const holidayMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const h of holidays) map.set(h.holidayDate, h.name);
    return map;
  }, [holidays]);

  const windowStart = useMemo(() => addDays(today, windowOffset), [today, windowOffset]);
  const days = useMemo(() => {
    return Array.from({ length: 14 }, (_, idx) => {
      const date = addDays(windowStart, idx);
      return { date, ...formatDayMeta(date, holidayMap) };
    });
  }, [holidayMap, windowStart]);

  const windowEnd = days[days.length - 1]?.date ?? today;

  const rows = useMemo(() => {
    const filteredLeaves = leaves.filter((lv) => {
      if (lv.status === "rejected" || lv.status === "cancelled") return false;
      if (statusFilter !== "all" && lv.status !== statusFilter) return false;
      return lv.endDate >= windowStart && lv.startDate <= windowEnd;
    });

    const mapped = people.map((person) => {
      const personLeaves = filteredLeaves.filter(
        (lv) => lv.employeeId === person.employeeId || lv.employeeRowId === person.id
      );
      return { person, personLeaves };
    });

    // Prioritize people with planned absences in the window so active bars appear at the top
    mapped.sort((a, b) => b.personLeaves.length - a.personLeaves.length);
    return mapped.slice(0, 6);
  }, [leaves, people, statusFilter, windowEnd, windowStart]);

  return (
    <section className="panel pa-board-panel">
      <div className="pa-board-header">
        <div>
          <h2>Planned Absences</h2>
        </div>
        <div className="pa-board-actions">
          <div className="pa-date-chip">
            <button type="button" onClick={() => setWindowOffset((v) => v - 7)} aria-label="Previous week">
              <ChevronLeft size={14} />
            </button>
            <CalendarDays size={14} />
            <span>{formatWindowLabel(today)}</span>
            <button type="button" onClick={() => setWindowOffset((v) => v + 7)} aria-label="Next week">
              <ChevronRight size={14} />
            </button>
          </div>
          <label className="att-filter-pill">
            <Filter size={14} />
            <select
              aria-label="Filter planned absences"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as "all" | "approved" | "pending")}
            >
              <option value="all">Filter</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
            </select>
          </label>
          <button type="button" className="att-view-btn" onClick={() => onNavigate("leave")}>
            View all <ArrowUpRight size={14} />
          </button>
        </div>
      </div>

      <div className="pa-grid-scroll">
        <div className="pa-grid">
          <div className="pa-header-corner">Employees</div>
          {days.map((day) => {
            const isToday = day.date === today;
            return (
              <div
                key={day.date}
                className={`pa-day-head ${isToday ? "is-today" : ""} ${day.isOff ? "is-off" : ""}`}
                title={day.holidayName || undefined}
              >
                <span>{day.weekday}</span>
                <strong>{day.dayNum}</strong>
              </div>
            );
          })}

          {rows.map(({ person, personLeaves }) => (
            <div key={person.id} className="pa-row">
              <div className="pa-emp-card">
                <UserAvatar user={{ name: person.name, photoUrl: person.photoUrl }} className="pa-emp-avatar" />
                <div className="pa-emp-copy">
                  <strong>{person.name}</strong>
                  <small>{person.team || (person.employmentType === "intern" ? "Intern" : person.role === "team_lead" ? "Team Lead" : "Employee")}</small>
                </div>
              </div>

              <div className="pa-row-cells">
                {days.map((day) => {
                  const isToday = day.date === today;
                  return (
                    <div
                      key={`${person.id}-${day.date}`}
                      className={`pa-cell ${day.isOff ? "is-off" : ""}`}
                      title={day.holidayName || undefined}
                    >
                      {isToday && <span className="pa-today-dash" aria-hidden="true" />}
                    </div>
                  );
                })}

                {personLeaves.map((lv) => {
                  const clampedStart = lv.startDate < windowStart ? windowStart : lv.startDate;
                  const clampedEnd = lv.endDate > windowEnd ? windowEnd : lv.endDate;
                  const startIdx = days.findIndex((d) => d.date === clampedStart);
                  const endIdx = days.findIndex((d) => d.date === clampedEnd);
                  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) return null;

                  const tone = leaveTone(lv);
                  const leftPct = (startIdx / days.length) * 100;
                  const widthPct = ((endIdx - startIdx + 1) / days.length) * 100;

                  return (
                    <div
                      key={lv.id}
                      className={`pa-leave-bar ${tone.cls}`}
                      style={{ left: `calc(${leftPct}% + 4px)`, width: `calc(${widthPct}% - 8px)` }}
                      title={`${person.name} · ${lv.leaveType} (${lv.status}) · ${formatDate(lv.startDate)} – ${formatDate(lv.endDate)}`}
                    >
                      <span className="pa-bar-icon">
                        {tone.kind === "sick" ? (
                          <HeartPulse size={14} />
                        ) : tone.kind === "vacation" ? (
                          <Palmtree size={14} />
                        ) : (
                          <LogOut size={14} />
                        )}
                      </span>
                      <span className="pa-bar-title">{lv.leaveType || "Leave"}</span>
                      <span className="pa-bar-status">
                        • {lv.status[0].toUpperCase() + lv.status.slice(1)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
