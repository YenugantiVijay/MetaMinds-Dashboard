import type { Attendance } from "../../types";
import { formatDate, formatTime, durationLabel, shortEmployeeId } from "../../services/api";
import { EmptyState } from "../../components/ui/EmptyState";
import { UserAvatar } from "../../components/ui/UserAvatar";

export interface AttendanceTableProps {
  rows: Attendance[];
  own?: boolean;
  timezone?: string;
  ownName?: string;
  ownEmployeeId?: string | null;
  ownPosition?: string | null;
  ownPhotoUrl?: string | null;
  expectedMinutes?: number;
  onEmployeeClick?: (employeeRowId: number) => void;
}

const SHIFT_START_MIN = 10 * 60; // 10:00 AM
const SHIFT_CANVAS_MIN = 10 * 60; // 10:00 AM -> 8:00 PM (600 mins covering 8h shift + overtime)

function timeMinutes(value?: string | null, timezone?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(timezone ? { timeZone: timezone } : {}),
  }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

function CircularProgressRing({ percentage, complete, active }: { percentage: number; complete: boolean; active: boolean }) {
  const size = 44;
  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const offset = circumference - (clamped / 100) * circumference;

  const tone = complete
    ? "is-complete"
    : clamped >= 75
    ? "is-indigo"
    : active || clamped > 0
    ? "is-cyan"
    : "is-empty";

  return (
    <div className={`att-ring-wrap ${tone}`} title={`${clamped}% of 8h shift`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          className="att-ring-bg"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
        />
        <circle
          className="att-ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="att-ring-label">{clamped}%</span>
    </div>
  );
}

export function AttendanceTable({
  rows,
  own = false,
  timezone,
  ownName = "My attendance",
  ownEmployeeId,
  ownPosition,
  ownPhotoUrl,
  expectedMinutes = 480,
  onEmployeeClick,
}: AttendanceTableProps) {
  if (!rows.length) {
    return (
      <EmptyState
        title="No attendance records"
        detail="Check-in records will appear here after staff activity."
      />
    );
  }

  return (
    <div
      className={`attendance-board ${own ? "attendance-board-own" : ""}`}
      role="table"
      aria-label={own ? "Recent attendance" : "Today's attendance"}
    >
      <div className="attendance-board-header" role="row">
        {!own && <span role="columnheader">Staff member</span>}
        <span role="columnheader">Date</span>
        <span role="columnheader">Shift Timeline (10a–6p)</span>
        <span role="columnheader">Check in</span>
        <span role="columnheader">Check out</span>
        <span role="columnheader">Duration</span>
        <span role="columnheader" style={{ textAlign: "center" }}>Progress</span>
      </div>
      <div className="attendance-board-scroll">
        {rows.map((row) => {
          const name = own ? ownName : row.name || "Employee";
          const position = own ? ownPosition : row.position;
          const employeeId = own ? ownEmployeeId : row.employeeId;
          const shortId = shortEmployeeId(employeeId);
          const photoUrl = own ? ownPhotoUrl : row.photoUrl;
          const isLive = !row.checkOut;

          const breakMinutes = row.breakMinutes ?? 0;
          const liveElapsedMins = isLive && row.checkIn
            ? Math.max(0, Math.round((Date.now() - Date.parse(row.checkIn)) / 60000) - breakMinutes)
            : 0;
          const effectiveWorked = row.workedMinutes !== null && row.workedMinutes !== undefined
            ? row.workedMinutes
            : row.activeWorkMinutes ?? liveElapsedMins;

          const calculatedPercentage = Math.min(100, Math.round((effectiveWorked / expectedMinutes) * 100));
          const percentage = row.progress?.percentage ?? calculatedPercentage;
          const complete = row.progress?.complete ?? (!isLive && percentage >= 100);

          const startMinutes = timeMinutes(row.checkIn, timezone);
          const lateMinutes = startMinutes !== null ? Math.max(0, startMinutes - SHIFT_START_MIN) : 0;
          const clampedStart = startMinutes !== null ? Math.max(0, startMinutes - SHIFT_START_MIN) : 0;

          const overtimeMinutes = Math.max(0, effectiveWorked - expectedMinutes);
          const workingMinutes = Math.max(0, effectiveWorked - overtimeMinutes);

          const startPercent = Math.min(92, (clampedStart / SHIFT_CANVAS_MIN) * 100);
          const latePercent = lateMinutes > 0 ? Math.min(startPercent, (lateMinutes / SHIFT_CANVAS_MIN) * 100) : 0;
          const workingPercent = Math.min(100 - startPercent, (workingMinutes / SHIFT_CANVAS_MIN) * 100);
          const breakPercent = Math.min(100 - startPercent - workingPercent, (breakMinutes / SHIFT_CANVAS_MIN) * 100);
          const overtimePercent = Math.min(
            100 - startPercent - workingPercent - breakPercent,
            (overtimeMinutes / SHIFT_CANVAS_MIN) * 100,
          );

          const roleSubtitle = position || (row.role === "team_lead" ? "Team Lead" : row.role === "hr" ? "Human Resources" : "Employee");

          const clickableId = !own && row.employeeRowId && onEmployeeClick ? row.employeeRowId : null;

          return (
            <div
              className={`attendance-board-row ${clickableId ? "is-clickable" : ""}`}
              role="row"
              key={`${row.employeeId || "own"}-${row.date}`}
              onClick={() => clickableId && onEmployeeClick?.(clickableId)}
            >
              {!own && (
                <div className="attendance-board-person" role="cell">
                  <UserAvatar
                    user={{ name, photoUrl }}
                    className="attendance-board-avatar"
                  />
                  <span>
                    <strong className="emp-name-with-id">
                      <span>{name}</span>
                      {shortId && <span className="emp-short-id">{shortId}</span>}
                    </strong>
                    <small title={roleSubtitle}>{roleSubtitle}</small>
                  </span>
                </div>
              )}
              <div className="attendance-board-date" role="cell">
                <strong>{formatDate(row.date)}</strong>
                <small className={isLive ? "is-live-text" : ""}>{row.checkOut ? "Completed" : "In progress"}</small>
              </div>
              <div className="attendance-board-timeline" role="cell">
                <span
                  className="attendance-board-timeline-track shift-canvas-track"
                  aria-hidden="true"
                  title={`Working: ${durationLabel(workingMinutes)}${breakMinutes > 0 ? ` · Break: ${durationLabel(breakMinutes)}` : ""}${overtimeMinutes > 0 ? ` · Overtime: ${durationLabel(overtimeMinutes)}` : ""}`}
                >
                  <i className="shift-tick" style={{ left: "0%" }} />
                  <i className="shift-tick" style={{ left: "40%" }} />
                  <i className="shift-tick shift-tick-end" style={{ left: "80%" }} />
                  {startMinutes !== null && (
                    <>
                      {lateMinutes > 0 && (
                        <i
                          className="timeline-late-bar"
                          style={{ left: "0%", width: `${latePercent}%` }}
                        />
                      )}
                      {workingPercent > 0 && (
                        <i
                          className={isLive ? "timeline-working-live" : "timeline-working-indigo"}
                          style={{ left: `${startPercent}%`, width: `${Math.max(2, workingPercent)}%` }}
                        />
                      )}
                      {breakMinutes > 0 && (
                        <i
                          className="timeline-break-amber"
                          style={{
                            left: `${startPercent + workingPercent}%`,
                            width: `${breakPercent}%`,
                          }}
                        />
                      )}
                      {overtimeMinutes > 0 && (
                        <i
                          className="timeline-overtime-rose"
                          style={{
                            left: `${startPercent + workingPercent + breakPercent}%`,
                            width: `${overtimePercent}%`,
                          }}
                        />
                      )}
                    </>
                  )}
                </span>
                <span className="attendance-board-timeline-labels">
                  <span><i className="timeline-working-indigo" />Working</span>
                  <span><i className="timeline-break-amber" />Break</span>
                  <span><i className="timeline-overtime-rose" />Overtime</span>
                  {lateMinutes > 0 && <span><i className="timeline-late-bar" />Late</span>}
                </span>
              </div>
              <div className="attendance-board-time" role="cell">
                <small>Check in</small>
                <strong>{formatTime(row.checkIn, timezone)}</strong>
              </div>
              <div className="attendance-board-time" role="cell">
                <small>Check out</small>
                <strong>{formatTime(row.checkOut, timezone)}</strong>
              </div>
              <div className="attendance-board-duration" role="cell">
                <small>Duration</small>
                <strong>{row.workedMinutes !== null ? durationLabel(row.workedMinutes) : durationLabel(effectiveWorked)}</strong>
              </div>
              <div className="attendance-board-progress" role="cell">
                <CircularProgressRing percentage={percentage} complete={complete} active={isLive} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
