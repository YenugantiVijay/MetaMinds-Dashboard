import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Bell, CalendarDays, Clock3, Fingerprint, ShieldCheck } from "lucide-react";
import type { NotifyFn } from "../../types";
import { api, formatDate } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { LoadingState } from "../../components/ui/LoadingState";
import { PageHeader } from "../../components/ui/PageHeader";

export interface SettingsPageProps {
  notify: NotifyFn;
}

export function SettingsPage({ notify }: SettingsPageProps) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [ceoNotificationConfigured, setCeoNotificationConfigured] = useState(false);
  const [pendingEmails, setPendingEmails] = useState(0);
  const [failedEmails, setFailedEmails] = useState(0);
  const [smtpSource, setSmtpSource] = useState<"env" | "database" | "none">("none");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpFrom, setSmtpFrom] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [smtpHasPassword, setSmtpHasPassword] = useState(false);
  const [ceoAlertEmail, setCeoAlertEmail] = useState("");
  const [holidays, setHolidays] = useState<Array<{
    id: number; holidayDate: string; name: string;
    kind?: "government" | "ceo" | "legacy";
    sourceUrl?: string | null; note?: string | null;
  }>>([]);
  const [companyToday, setCompanyToday] = useState("");
  const [holidayEndDate, setHolidayEndDate] = useState("");
  const [holidayNote, setHolidayNote] = useState("");
  const [adjustingHolidayId, setAdjustingHolidayId] = useState<number | null>(null);
  const [adjustedDate, setAdjustedDate] = useState("");
  const [adjustedSource, setAdjustedSource] = useState("");
  const [holidayDate, setHolidayDate] = useState("");
  const [holidayName, setHolidayName] = useState("");
  const [holidayBusy, setHolidayBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [emailActionBusy, setEmailActionBusy] = useState(false);
  const [testEmailRecipient, setTestEmailRecipient] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [result, calendar] = await Promise.all([
        api<{
          settings: Record<string, string>;
          emailConfigured: boolean;
          ceoNotificationConfigured: boolean;
          pendingEmails: number;
          failedEmails: number;
          smtpConfig?: {
            source: "env" | "database" | "none";
            host: string;
            port: string;
            secure: boolean;
            user: string;
            from: string;
            hasPassword: boolean;
            ceoNotificationEmail: string;
          };
        }>("/api/settings"),
        api<{
          today: string;
          holidays: Array<{
            id: number; holidayDate: string; name: string;
            kind?: "government" | "ceo" | "legacy";
            sourceUrl?: string | null; note?: string | null;
          }>;
        }>("/api/company-calendar"),
      ]);
      setHolidays(calendar.holidays);
      setCompanyToday(calendar.today);
      setSettings(result.settings);
      setEmailConfigured(result.emailConfigured);
      setCeoNotificationConfigured(result.ceoNotificationConfigured);
      setPendingEmails(result.pendingEmails);
      setFailedEmails(result.failedEmails);
      if (result.smtpConfig) {
        setSmtpSource(result.smtpConfig.source);
        setSmtpHost(result.smtpConfig.host);
        setSmtpPort(result.smtpConfig.port || "587");
        setSmtpSecure(result.smtpConfig.secure);
        setSmtpUser(result.smtpConfig.user);
        setSmtpFrom(result.smtpConfig.from);
        setSmtpHasPassword(result.smtpConfig.hasPassword);
        setCeoAlertEmail(result.smtpConfig.ceoNotificationEmail || "");
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not load settings.", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  function change(key: string, value: string) {
    setSettings((current) => ({ ...current, [key]: value }));
  }

  const attendancePolicyConfirmed = settings.attendance_policy_confirmed === "true";

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/api/settings", {
        method: "POST",
        body: JSON.stringify({
          timezone: settings.timezone,
          company_branch: settings.company_branch || "Head Office",
          scheduled_start: settings.scheduled_start || "10:00",
          scheduled_end: settings.scheduled_end || "18:00",
          expected_working_minutes: attendancePolicyConfirmed ? settings.expected_working_minutes : "",
          absence_warning_hours: settings.absence_warning_hours,
          attendance_policy_confirmed: attendancePolicyConfirmed ? "true" : "false",
        }),
      });
      notify("Company settings saved.");
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save company settings.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function addHoliday() {
    if (!holidayDate || !holidayName.trim()) {
      notify("Enter a company closure date and name.", "error");
      return;
    }
    setHolidayBusy(true);
    try {
      const response = await api<{ count: number }>("/api/company-holidays/declare", {
        method: "POST",
        body: JSON.stringify({
          startDate: holidayDate,
          endDate: holidayEndDate || holidayDate,
          name: holidayName,
          note: holidayNote,
        }),
      });
      setHolidayDate("");
      setHolidayEndDate("");
      setHolidayName("");
      setHolidayNote("");
      notify(`${response.count} company day(s) off declared. Employees have been notified.`);
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not add company holiday.", "error");
    } finally {
      setHolidayBusy(false);
    }
  }

  async function removeHoliday(id: number) {
    setHolidayBusy(true);
    try {
      await api("/api/company-holidays/remove", {
        method: "POST",
        body: JSON.stringify({ id }),
      });
      notify("Company holiday removed.");
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not remove company holiday.", "error");
    } finally {
      setHolidayBusy(false);
    }
  }

  async function correctHolidayDate() {
    if (!adjustingHolidayId || !adjustedDate) {
      notify("Select the corrected date.", "error");
      return;
    }
    setHolidayBusy(true);
    try {
      await api("/api/company-holidays/reschedule", {
        method: "POST",
        body: JSON.stringify({ id: adjustingHolidayId, date: adjustedDate, sourceUrl: adjustedSource }),
      });
      setAdjustingHolidayId(null);
      setAdjustedDate("");
      setAdjustedSource("");
      notify("Holiday date corrected. Employees have been notified.");
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not correct holiday date.", "error");
    } finally { setHolidayBusy(false); }
  }

  function applyGmailPreset() {
    setSmtpHost("smtp.gmail.com");
    setSmtpPort("465");
    setSmtpSecure(true);
    if (!smtpFrom.trim() && smtpUser.trim()) setSmtpFrom(smtpUser.trim());
    notify("Gmail SSL preset applied. Enter your Gmail address and 16-character Google App Password, then click Save & Verify SMTP.");
  }

  async function saveSmtpSettings() {
    setEmailActionBusy(true);
    try {
      const result = await api<{ message: string }>("/api/settings/email/config", {
        method: "POST",
        body: JSON.stringify({
          host: smtpHost,
          port: smtpPort,
          secure: smtpSecure,
          user: smtpUser,
          from: smtpFrom || smtpUser,
          password: smtpPassword,
          ceoNotificationEmail: ceoAlertEmail,
        }),
      });
      setSmtpPassword("");
      notify(result.message);
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not save SMTP settings.", "error");
    } finally {
      setEmailActionBusy(false);
    }
  }

  async function sendTestEmail() {
    setEmailActionBusy(true);
    try {
      const result = await api<{ message: string }>("/api/settings/email/test", {
        method: "POST",
        body: JSON.stringify(testEmailRecipient.trim() ? { recipient: testEmailRecipient.trim() } : {}),
      });
      notify(result.message);
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Test email failed.", "error");
    } finally {
      setEmailActionBusy(false);
    }
  }

  async function retryFailedEmails() {
    setEmailActionBusy(true);
    try {
      const result = await api<{ queued: number; pendingEmails: number; failedEmails: number }>("/api/settings/email/retry", {
        method: "POST",
        body: JSON.stringify({}),
      });
      notify(
        result.failedEmails === 0
          ? `Retried ${result.queued} queued email(s) successfully.`
          : `Retried ${result.queued} email(s); ${result.pendingEmails} pending, ${result.failedEmails} failed.`,
      );
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not retry queued emails.", "error");
    } finally {
      setEmailActionBusy(false);
    }
  }

  const upcomingHolidays = holidays.filter((item) => !companyToday || item.holidayDate >= companyToday);

  if (loading) return <LoadingState />;

  return (
    <div className="page-content">
      <PageHeader
        title="Company settings"
        subtitle="Configure approved attendance policies and review service readiness."
      />
      <form className="settings-layout" onSubmit={save}>
        <section className="panel settings-panel">
          <div className="panel-heading">
            <div>
              <h2>Attendance policy</h2>
              <p>Attendance uses server timestamps and the configured company timezone.</p>
            </div>
            <Clock3 size={18} />
          </div>
          {!attendancePolicyConfirmed && (
            <div className="notice notice-warning">
              <ShieldCheck size={17} />
              <span>
                Schedule policy is not confirmed. Automatic absence reminders and attendance completion
                percentages are disabled until an authorized CEO confirms the real working hours.
              </span>
            </div>
          )}
          {attendancePolicyConfirmed && (
            <div className="notice notice-info">
              <ShieldCheck size={17} />
              <span>
                Attendance policy confirmed. Automated reminders will use the schedule below and the company
                holiday calendar.
              </span>
            </div>
          )}
          <div className="settings-grid">
            <label>
              Branch / Office location
              <input
                maxLength={80}
                value={settings.company_branch || "Head Office"}
                onChange={(event) => change("company_branch", event.target.value)}
                placeholder="e.g. Hyderabad HQ"
              />
              <small>Shown in portal headers across active sessions.</small>
            </label>
            <label>
              Company timezone
              <input
                required
                value={settings.timezone || ""}
                onChange={(event) => change("timezone", event.target.value)}
                placeholder="Asia/Kolkata"
              />
              <small>Use an IANA timezone name.</small>
            </label>
            <label>
              Scheduled start
              <input
                required={attendancePolicyConfirmed}
                type="time"
                value={attendancePolicyConfirmed ? settings.scheduled_start || "" : ""}
                onChange={(event) => change("scheduled_start", event.target.value)}
              />
            </label>
            <label>
              Scheduled end
              <input
                required={attendancePolicyConfirmed}
                type="time"
                value={attendancePolicyConfirmed ? settings.scheduled_end || "" : ""}
                onChange={(event) => change("scheduled_end", event.target.value)}
              />
            </label>
            <label>
              Expected workday hours
              <input
                required={attendancePolicyConfirmed}
                type="number"
                min="0.25"
                max="24"
                step="0.25"
                value={
                  attendancePolicyConfirmed && settings.expected_working_minutes
                    ? Number(settings.expected_working_minutes) / 60
                    : ""
                }
                onChange={(event) =>
                  change(
                    "expected_working_minutes",
                    event.target.value ? String(Math.round(Number(event.target.value) * 60)) : ""
                  )
                }
                placeholder="Set approved hours"
              />
              <small>Enter the actual company-approved duration; it is not assumed by the system.</small>
            </label>
            <label>
              Manager review threshold
              <input
                required
                type="number"
                min="1"
                max="24"
                value={settings.absence_warning_hours || "3"}
                onChange={(event) => change("absence_warning_hours", event.target.value)}
              />
              <small>
                Employees receive hourly reminders from shift start; unresolved cases are flagged after this
                many hours. No automatic salary deduction.
              </small>
            </label>
            <label className="full-width consent-row">
              <input
                type="checkbox"
                checked={attendancePolicyConfirmed}
                onChange={(event) => {
                  const confirmed = event.target.checked;
                  setSettings((current) => ({
                    ...current,
                    attendance_policy_confirmed: confirmed ? "true" : "false",
                    ...(!confirmed ? { expected_working_minutes: "" } : {}),
                  }));
                }}
              />
              <span>
                I confirm these working hours and attendance rules are approved company policy. Automated
                absence reminders and attendance completion percentages stay disabled until this is checked.
              </span>
            </label>
          </div>
        </section>
        <section className="panel settings-panel ceo-holiday-manager" aria-label="CEO company holidays">
          <div className="panel-heading">
            <div>
              <h2>Company holidays &amp; CEO-declared days off</h2>
              <p>Declare unplanned single-day or multi-day closures, and review verified festival dates.</p>
            </div>
            <CalendarDays size={18} />
          </div>
          <p className="ceo-holiday-help">
            Only the CEO can change the company holiday calendar. Government holidays follow the
            verified Andhra Pradesh 2026 notification. If a festival date changes, correct the
            upcoming holiday with an updated official source. Optional festival observances
            shown to employees are not automatically days off.
          </p>
          <div className="settings-grid">
            <label>
              First day off
              <input type="date" min={companyToday || undefined} value={holidayDate}
                onChange={(event) => { setHolidayDate(event.target.value); setHolidayEndDate(""); }} />
            </label>
            <label>
              Last day off (optional)
              <input type="date" min={holidayDate || companyToday || undefined} value={holidayEndDate}
                onChange={(event) => setHolidayEndDate(event.target.value)} />
              <small>Leave blank to declare one day. Up to 31 consecutive days.</small>
            </label>
            <label>
              Name / occasion
              <input maxLength={120} value={holidayName}
                onChange={(event) => setHolidayName(event.target.value)}
                placeholder="e.g. Company special holiday, local festival" />
            </label>
            <label>
              Reason or details (optional)
              <input maxLength={500} value={holidayNote}
                onChange={(event) => setHolidayNote(event.target.value)}
                placeholder="e.g. Company annual celebration" />
            </label>
            <div className="settings-holiday-action">
              <Button type="button" disabled={holidayBusy || !holidayDate || !holidayName.trim()}
                onClick={() => void addHoliday()}>
                {holidayBusy ? "Saving…" : "Declare company day off"}
              </Button>
            </div>
          </div>
          {upcomingHolidays.length ? (
            <div className="table-scroll">
              <table>
                <thead><tr><th>Date</th><th>Holiday / occasion</th><th>Category</th><th>Actions</th></tr></thead>
                <tbody>{upcomingHolidays.map((holiday) => (
                  <tr key={holiday.id}>
                    <td>{formatDate(holiday.holidayDate)}</td>
                    <td><strong>{holiday.name}</strong>
                      {holiday.note && <small className="table-sub">{holiday.note}</small>}
                      {holiday.sourceUrl && <small className="table-sub">
                        <a className="holiday-source-link" href={holiday.sourceUrl} target="_blank" rel="noopener noreferrer">
                          Official source
                        </a>
                      </small>}
                    </td>
                    <td><span className={`holiday-kind ${holiday.kind === "ceo" ? "ceo" : ""}`}>
                      {holiday.kind === "government" ? "Government" : holiday.kind === "ceo" ? "CEO-declared" : "Previously configured"}
                    </span></td>
                    <td>
                      {holiday.holidayDate > companyToday ? (
                        <div className="hub-save-actions">
                          <Button type="button" variant="quiet" disabled={holidayBusy}
                            onClick={() => {
                              setAdjustingHolidayId(holiday.id);
                              setAdjustedDate(holiday.holidayDate);
                              setAdjustedSource("");
                            }}>Correct date</Button>
                          {holiday.kind !== "government" && <Button type="button" variant="quiet"
                            disabled={holidayBusy} onClick={() => void removeHoliday(holiday.id)}>Remove</Button>}
                        </div>
                      ) : <span className="muted-cell">Today — locked</span>}
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No upcoming holidays configured"
              detail="Declare an additional company day off or verify the annual government holiday register."
              icon={<CalendarDays size={22} />} />
          )}
          {adjustingHolidayId !== null && (
            <div className="holiday-correct-form" role="group" aria-label="Correct future holiday date">
              <label>Corrected date
                <input type="date" min={companyToday || undefined} value={adjustedDate}
                  onChange={(event) => setAdjustedDate(event.target.value)}/>
              </label>
              <label>Updated official notice URL
                <input type="url" maxLength={500} placeholder="https://…"
                  value={adjustedSource} onChange={(event) => setAdjustedSource(event.target.value)}/>
                <small>Required for government holidays.</small>
              </label>
              <Button type="button" disabled={holidayBusy || !adjustedDate}
                onClick={() => void correctHolidayDate()}>Save corrected date</Button>
              <Button type="button" variant="secondary" onClick={() => setAdjustingHolidayId(null)}>Cancel</Button>
            </div>
          )}
          <p className="settings-footnote">
            Dates already in progress or past cannot be removed or rescheduled. Future changes are
            audited and reflected in employee leave and attendance calculations.
          </p>
        </section>
        <section className="panel settings-panel">
          <div className="panel-heading">
            <div>
              <h2>Employee ID format</h2>
              <p>Assigned once, after CEO approval, using the approval year and unguessable non-zero digits.</p>
            </div>
            <Fingerprint size={18} />
          </div>
          <div className="format-preview">
            <small>Generated format</small>
            <strong>MM-YYYY-NNNN</strong>
            <small>Example: MM-2026-7492 (No zeros, unguessable)</small>
          </div>
        </section>
        <section className="panel settings-panel">
          <div className="panel-heading">
            <div>
              <h2>Email delivery</h2>
              <p>Secrets stay in the server environment and are never exposed to the browser.</p>
            </div>
            <Bell size={18} />
          </div>
          <div className="config-status">
            <div>
              <span className={`status-dot ${emailConfigured ? "dot-enabled" : ""}`} />
              <strong>{emailConfigured ? "SMTP configured" : "SMTP not configured"}</strong>
              <small>
                {emailConfigured
                  ? `${pendingEmails} queued · ${failedEmails} failed`
                  : "Configure SMTP_HOST, SMTP_FROM, and matching SMTP credentials to send email verification codes and application confirmations."}
              </small>
            </div>
            <div>
              <span className={`status-dot ${ceoNotificationConfigured ? "dot-enabled" : ""}`} />
              <strong>{ceoNotificationConfigured ? "CEO email configured" : "CEO email not configured"}</strong>
              <small>Receives new registration alerts when an applicant submits onboarding documents.</small>
            </div>
          </div>
          <div className="smtp-setup-card">
            <div className="smtp-setup-head">
              <div>
                <strong>SMTP Mail Server Setup</strong>
                <small>
                  {smtpSource === "env"
                    ? "Loaded from server .env variables."
                    : smtpSource === "database"
                    ? "Encrypted and saved in portal settings."
                    : "Configure Gmail or any SMTP provider below so registration links, OTP codes, and role notices email immediately."}
                </small>
              </div>
              <Button type="button" variant="quiet" disabled={smtpSource === "env"} onClick={applyGmailPreset}>
                Use Gmail Preset (465 SSL)
              </Button>
            </div>
            <div className="settings-grid">
              <label>
                SMTP host
                <input
                  value={smtpHost}
                  disabled={smtpSource === "env"}
                  onChange={(event) => setSmtpHost(event.target.value)}
                  placeholder="smtp.gmail.com"
                />
              </label>
              <label>
                SMTP port
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={smtpPort}
                  disabled={smtpSource === "env"}
                  onChange={(event) => setSmtpPort(event.target.value)}
                  placeholder="465"
                />
              </label>
              <label>
                SMTP username / email
                <input
                  type="email"
                  value={smtpUser}
                  disabled={smtpSource === "env"}
                  onChange={(event) => {
                    const next = event.target.value;
                    setSmtpUser(next);
                    if (!smtpFrom || smtpFrom === smtpUser) setSmtpFrom(next);
                  }}
                  placeholder="notifications@yourcompany.com"
                />
              </label>
              <label>
                SMTP App Password / Password
                <input
                  type="password"
                  autoComplete="new-password"
                  value={smtpPassword}
                  disabled={smtpSource === "env"}
                  onChange={(event) => setSmtpPassword(event.target.value)}
                  placeholder={smtpHasPassword ? "•••••••••••• (saved — leave blank to keep)" : "16-char Google App Password"}
                />
              </label>
              <label>
                From email address
                <input
                  type="email"
                  value={smtpFrom}
                  disabled={smtpSource === "env"}
                  onChange={(event) => setSmtpFrom(event.target.value)}
                  placeholder="notifications@yourcompany.com"
                />
              </label>
              <label>
                CEO alert email (optional)
                <input
                  type="email"
                  value={ceoAlertEmail}
                  disabled={smtpSource === "env"}
                  onChange={(event) => setCeoAlertEmail(event.target.value)}
                  placeholder="ceo@yourcompany.com"
                />
              </label>
              <label className="full-width consent-row">
                <input
                  type="checkbox"
                  checked={smtpSecure}
                  disabled={smtpSource === "env"}
                  onChange={(event) => setSmtpSecure(event.target.checked)}
                />
                <span>Use implicit SSL/TLS (check this for port 465 / Gmail; uncheck for STARTTLS on port 587).</span>
              </label>
            </div>
            {smtpSource !== "env" && (
              <div className="hub-save-actions" style={{ marginTop: "12px" }}>
                <Button
                  type="button"
                  disabled={emailActionBusy || !smtpHost.trim() || !(smtpFrom.trim() || smtpUser.trim())}
                  onClick={() => void saveSmtpSettings()}
                >
                  {emailActionBusy ? "Verifying SMTP…" : "Save & Verify SMTP"}
                </Button>
              </div>
            )}
          </div>
          <div className="settings-grid" style={{ marginTop: "14px" }}>
            <label>
              Verify live SMTP delivery
              <input
                type="email"
                maxLength={254}
                value={testEmailRecipient}
                onChange={(event) => setTestEmailRecipient(event.target.value)}
                placeholder="Test recipient (blank uses CEO sign-in email)"
              />
            </label>
            <div className="hub-save-actions" style={{ alignItems: "flex-end", paddingBottom: "2px" }}>
              <Button
                type="button"
                variant="secondary"
                disabled={!emailConfigured || emailActionBusy}
                onClick={() => void sendTestEmail()}
              >
                {emailActionBusy ? "Testing…" : "Send test email"}
              </Button>
              {failedEmails > 0 && (
                <Button
                  type="button"
                  variant="quiet"
                  disabled={!emailConfigured || emailActionBusy}
                  onClick={() => void retryFailedEmails()}
                >
                  Retry {failedEmails} failed
                </Button>
              )}
            </div>
          </div>
          <p className="settings-footnote">
            Email verification codes and application messages use the configured server-side SMTP service. A
            queued message is not guaranteed to reach the inbox.
          </p>
        </section>
        <div className="settings-submit">
          <span>Working hours and attendance reminders follow the configured company policy.</span>
          <Button disabled={busy}>{busy ? "Saving…" : "Save settings"}</Button>
        </div>
      </form>
    </div>
  );
}
