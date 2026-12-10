import type { Attendance } from "../../types";
import { formatDate, formatTime, durationLabel } from "../../services/api";
import { EmptyState } from "../../components/ui/EmptyState";
import { UserAvatar } from "../../components/ui/UserAvatar";

export interface AttendanceTableProps {
  rows: Attendance[];
  own?: boolean;
  timezone?: string;
  ownName?: string;
  ownEmployeeId?: string | null;
  ownPhotoUrl?: string | null;
  expectedMinutes?: number;
}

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

export function AttendanceTable({
  rows,
  own = false,
  timezone,
  ownName = "My attendance",
  ownEmployeeId,
  ownPhotoUrl,
  expectedMinutes = 480,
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
    <div className="attendance-board" role="table" aria-label="Today's attendance">
      <div className="attendance-board-header" role="row">
        <span role="columnheader">Staff member</span>
        <span role="columnheader">Date</span>
        <span role="columnheader">Timeline</span>
        <span role="columnheader">Check in</span>
        <span role="columnheader">Check out</span>
        <span role="columnheader">Duration</span>
        <span role="columnheader">Progress</span>
      </div>
      <div className="attendance-board-scroll">
        {rows.map((row) => {
          const name = own ? ownName : row.name || "Employee";
          const employeeId = own ? ownEmployeeId : row.employeeId;
          const photoUrl = own ? ownPhotoUrl : row.photoUrl;
          const calculatedPercentage = row.workedMinutes !== null && row.workedMinutes !== undefined
            ? Math.min(100, Math.round((row.workedMinutes / expectedMinutes) * 100))
            : 0;
          const percentage = row.progress?.percentage ?? calculatedPercentage;
          const complete = row.progress?.complete ?? percentage >= 100;
          const startMinutes = timeMinutes(row.checkIn, timezone);
          const overtimeMinutes = Math.max(0, (row.workedMinutes ?? 0) - expectedMinutes);
          const workingMinutes = Math.max(0, (row.workedMinutes ?? 0) - overtimeMinutes);
          const breakMinutes = row.breakMinutes ?? 0;
          const startPercent = startMinutes === null ? 0 : (startMinutes / 1440) * 100;
          const workingPercent = (workingMinutes / 1440) * 100;
          const breakPercent = (breakMinutes / 1440) * 100;
          const overtimePercent = (overtimeMinutes / 1440) * 100;

          return (
            <div
              className="attendance-board-row"
              role="row"
              key={`${row.employeeId || "own"}-${row.date}`}
            >
              <div className="attendance-board-person" role="cell">
                <UserAvatar
                  user={{ name, photoUrl }}
                  className="attendance-board-avatar"
                />
                <span>
                  <strong>{name}</strong>
                  <small>{employeeId || "Employee ID unavailable"}</small>
                </span>
              </div>
              <div className="attendance-board-date" role="cell">
                <strong>{formatDate(row.date)}</strong>
                <small>{row.checkOut ? "Completed" : "In progress"}</small>
              </div>
              <div className="attendance-board-timeline" role="cell">
                <span className="attendance-board-timeline-track" aria-hidden="true">
                  {startMinutes !== null && (
                    <>
                      <i
                        className="timeline-working"
                        style={{ left: `${startPercent}%`, width: `${workingPercent}%` }}
                      />
                      {breakMinutes > 0 && (
                        <i
                          className="timeline-break"
                          style={{
                            left: `${startPercent + workingPercent}%`,
                            width: `${breakPercent}%`,
                          }}
                        />
                      )}
                      {overtimeMinutes > 0 && (
                        <i
                          className="timeline-overtime"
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
                  <span><i className="timeline-working" />Working</span>
                  <span><i className="timeline-break" />Break</span>
                  <span><i className="timeline-overtime" />Overtime</span>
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
                <strong>{durationLabel(row.workedMinutes)}</strong>
              </div>
              <div className="attendance-board-progress" role="cell">
                <span className="attendance-board-progress-track">
                  <span
                    className={`attendance-board-progress-fill ${complete ? "is-complete" : ""}`}
                    style={{ width: `${percentage}%` }}
                  />
                </span>
                <strong>{percentage}%</strong>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
