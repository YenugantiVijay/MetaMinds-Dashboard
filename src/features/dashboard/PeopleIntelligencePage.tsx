// Temporarily commented out — People Intelligence is disabled across all portals for now.
/*
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Activity, Bot, BrainCircuit, Check, Clock3, Search, Sparkles, Users, X } from "lucide-react";
import type { Attendance, Dashboard, NotifyFn, User } from "../../types";
import { api, formatDate, formatTime } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { PageHeader } from "../../components/ui/PageHeader";
import { UserAvatar } from "../../components/ui/UserAvatar";

type Correction = {
  id: number; attendanceRecordId: number; date: string; employeeName?: string; employeeCode?: string; photoUrl?: string | null;
  currentCheckIn: string; currentCheckOut: string | null; proposedCheckIn: string | null;
  proposedCheckOut: string | null; reason: string; status: string; reviewedAt?: string | null;
};
type SkillRow = { employeeId: number; name: string; employeeCode: string; position: string; department: string | null; team: string | null; skill: string | null };

export function PeopleIntelligencePage({ user, notify }: { user: User; notify: NotifyFn }) {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [skillsMap, setSkillsMap] = useState<SkillRow[]>([]);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [mySkills, setMySkills] = useState("");
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState("");
  const [search, setSearch] = useState("");
  const [recordId, setRecordId] = useState("");
  const [proposedIn, setProposedIn] = useState("");
  const [proposedOut, setProposedOut] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, corr, skillRows, policy, skills] = await Promise.all([
        api<Dashboard>("/api/dashboard"), api<Correction[]>("/api/attendance/corrections"),
        api<SkillRow[]>("/api/skills-map"), api<{today:string}>("/api/policy"),
        user.role === "employee" ? api<string[]>("/api/me/skills") : Promise.resolve([] as string[]),
      ]);
      const attendanceRows = await api<Attendance[]>(`/api/attendance?month=${policy.today.slice(0, 7)}`);
      setDashboard(dash); setCorrections(corr); setSkillsMap(skillRows); setAttendance(attendanceRows);
      setMySkills(skills.join(", "));
      setRecordId((current) => current || String(attendanceRows[0]?.id ?? ""));
    } catch (error) { notify(error instanceof Error ? error.message : "People workspace could not be loaded.", "error"); }
    finally { setLoading(false); }
  }, [notify, user.role]);
  useEffect(() => { void load(); }, [load]);

  const skills = useMemo(() => {
    const grouped = new Map<string, SkillRow>();
    for (const item of skillsMap) if (item.skill) grouped.set(`${item.employeeId}:${item.skill.toLowerCase()}`, item);
    return [...grouped.values()].filter((item) => !search || `${item.skill} ${item.name} ${item.position} ${item.department ?? ""} ${item.team ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  }, [skillsMap, search]);

  function askAssistant(event: FormEvent) {
    event.preventDefault();
    const q = query.toLowerCase();
    if (/pending.*(leave|approval)|leave.*pending/.test(q)) setAnswer(`There ${dashboard?.pendingLeaves === 1 ? "is" : "are"} ${dashboard?.pendingLeaves ?? 0} pending leave request(s) ${user.role === "employee" ? "in your account" : "in the team records you can review"}.`);
    else if (/exception|review|attendance issue/.test(q)) setAnswer(`There ${exceptionCount} attendance exception(s) ${canReview ? "need review in your authorized view" : "are listed in your attendance history"}. No payroll deduction is automated.`);
    else if (/check.?in|present|attendance today/.test(q)) setAnswer(`${todayRecordCount} attendance record(s) are recorded for ${formatDate(dashboard?.today)} in your authorized view. This count reflects saved records, not an inferred headcount.`);
    else if (/skill|expert|know|experience/.test(q)) {
      const terms = q.split(/\s+/).filter((word) => word.length > 3 && !["find","show","people","person","skill","skills","team","with","know","knows","expert","expertise"].includes(word));
      const matches = skills.filter((row) => terms.some((word) => (row.skill ?? "").toLowerCase().includes(word)));
      setAnswer(matches.length ? `Matching skills in your authorized view: ${matches.slice(0,8).map((row) => `${row.name} — ${row.skill}`).join("; ")}.` : "No matching skill is listed in the profiles you can access. Employees can update their own skill tags below.");
    } else setAnswer("I can answer about pending leave, attendance exceptions, today's recorded attendance, and listed team skills. Ask one of those in plain language.");
  }

  async function saveSkills(event: FormEvent) {
    event.preventDefault(); setSaving(true);
    try { const result = await api<{ok:boolean;skills:string[]}>("/api/me/skills", { method:"POST", body:JSON.stringify({skills:mySkills.split(",").map((s)=>s.trim()).filter(Boolean)}) }); setMySkills(result.skills.join(", ")); notify("Your skill tags were saved."); await load(); }
    catch (error) { notify(error instanceof Error ? error.message : "Skills could not be saved.", "error"); }
    finally { setSaving(false); }
  }

  async function requestCorrection(event: FormEvent) {
    event.preventDefault(); setSaving(true);
    try {
      await api("/api/attendance/corrections", { method:"POST", body:JSON.stringify({
        attendanceRecordId:Number(recordId), checkIn:proposedIn ? new Date(proposedIn).toISOString() : null,
        checkOut:proposedOut ? new Date(proposedOut).toISOString() : null, reason,
      }) });
      setProposedIn(""); setProposedOut(""); setReason(""); notify("Correction request sent for manager review."); await load();
    } catch(error) { notify(error instanceof Error ? error.message : "Correction request could not be sent.", "error"); }
    finally { setSaving(false); }
  }

  async function reviewCorrection(item: Correction, decision: "approve"|"reject") {
    setSaving(true);
    try { await api(`/api/attendance/corrections/${item.id}/${decision}`, { method:"POST", body:JSON.stringify({}) }); notify(`Correction ${decision === "approve" ? "approved" : "rejected"}.`); await load(); }
    catch(error) { notify(error instanceof Error ? error.message : "Correction could not be reviewed.", "error"); }
    finally { setSaving(false); }
  }

  if (loading) return <div className="page-content"><p>Loading people intelligence…</p></div>;
  const canReview = user.role === "ceo" || user.role === "hr" || user.role === "team_lead";
  const openCorrections = corrections.filter((item) => item.status === "pending");
  const personalToday = dashboard?.attendance && !Array.isArray(dashboard.attendance) && dashboard.attendance.date === dashboard.today;
  const todayRecordCount = user.role === "employee" ? Number(Boolean(personalToday)) : dashboard?.present ?? 0;
  const exceptionCount = user.role === "employee"
    ? (dashboard?.exceptions ?? []).filter((item) => item.status !== "resolved").length
    : dashboard?.attendanceExceptions ?? 0;
  const recentWorkDays = (dashboard?.attendanceTrend ?? []).filter((row) => row.present > 0).slice(-7);
  const personalRecentMinutes = (dashboard?.recentAttendance ?? []).map((row) => row.workedMinutes).filter((value): value is number => typeof value === "number").slice(0, 7);
  const recentHoursPerDay = recentWorkDays.length
    ? (recentWorkDays.reduce((total, row) => total + (row.averageMinutes ?? 0), 0) / recentWorkDays.length / 60).toFixed(1)
    : personalRecentMinutes.length
      ? (personalRecentMinutes.reduce((total, value) => total + value, 0) / personalRecentMinutes.length / 60).toFixed(1)
      : "—";
  return <div className="page-content">
    <PageHeader title="People Intelligence" subtitle="A role-scoped workspace for workforce signals, skills, and human-reviewed requests." />
    <div className="people-intel-grid">
      <section className="people-intel-card people-intel-assistant">
        <div className="people-intel-title"><span><Bot size={19}/></span><div><h2>Ask MetaMinds</h2><p>Answers use only data available to your account.</p></div></div>
        <form onSubmit={askAssistant} className="people-intel-ask"><input value={query} onChange={(e)=>setQuery(e.target.value)} placeholder="Ask about attendance, leave, or team skills…" aria-label="Ask MetaMinds"/><Button type="submit"><Sparkles size={16}/> Ask</Button></form>
        {answer && <div className="people-intel-answer" role="status">{answer}</div>}
        <div className="people-intel-prompts"><button onClick={()=>setQuery("How many attendance exceptions need review?")}>Review attendance exceptions</button><button onClick={()=>setQuery("How many leave requests are pending?")}>Check pending leave</button><button onClick={()=>setQuery("Find people with React skills")}>Search team skills</button></div>
      </section>
      <section className="people-intel-card">
        <div className="people-intel-title"><span><Activity size={19}/></span><div><h2>Operations pulse</h2><p>Live counts from the current authorized view.</p></div></div>
        <div className="people-intel-metrics"><article><strong>{todayRecordCount}</strong><span>Attendance records today</span></article><article><strong>{exceptionCount}</strong><span>{canReview ? "Exceptions needing review" : "Open attendance exceptions"}</span></article><article><strong>{dashboard?.pendingLeaves ?? 0}</strong><span>{canReview ? "Pending team leave requests" : "Your pending leave requests"}</span></article><article><strong>{recentHoursPerDay}{recentHoursPerDay !== "—" ? "h" : ""}</strong><span>Avg. recorded hours across last 7 active days</span></article></div>
        <p className="people-intel-note"><ShieldCheckIcon/> Signals are descriptive. Reviews and employment decisions stay with authorized people.</p>
      </section>
      <section className="people-intel-card people-intel-wide">
        <div className="people-intel-title"><span><Users size={19}/></span><div><h2>Team skills map</h2><p>Search skills shared in profiles visible to you.</p></div></div>
        <label className="people-intel-search"><Search size={16}/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search skill, person, role, or team"/></label>
        <div className="people-skill-list">{skills.length ? skills.map((item,index)=><article key={`${item.employeeId}-${item.skill}-${index}`}><div><strong>{item.name}</strong><span>{item.position}{item.team ? ` · ${item.team}` : ""}</span></div><span className="people-skill-tag">{item.skill}</span></article>) : <p className="people-intel-empty">No matching skills are listed in the profiles you can access.</p>}</div>
        {user.role === "employee" && <form onSubmit={saveSkills} className="people-self-skills"><label htmlFor="my-skills">Your skills <span>Separate tags with commas, up to 30</span></label><div><input id="my-skills" maxLength={1800} value={mySkills} onChange={(e)=>setMySkills(e.target.value)} placeholder="React, customer research, Figma"/><Button type="submit" disabled={saving}>Save skills</Button></div></form>}
      </section>
      <section className="people-intel-card people-intel-wide">
        <div className="people-intel-title"><span><Clock3 size={19}/></span><div><h2>{canReview ? "Attendance correction review" : "Request an attendance correction"}</h2><p>{canReview ? "Review a teammate's proposed change before the company record is updated." : "Choose your own attendance record and explain the change for manager review."}</p></div></div>
        {!canReview && <form className="people-correction-form" onSubmit={requestCorrection}>
          <label>Attendance record<select required value={recordId} onChange={(e)=>setRecordId(e.target.value)}><option value="">Choose a record</option>{attendance.filter((row)=>row.id).map((row)=><option key={row.id} value={row.id}>{formatDate(row.date)} · {formatTime(row.checkIn)} – {formatTime(row.checkOut)}</option>)}</select></label>
          <label>Correct check-in <input type="datetime-local" value={proposedIn} onChange={(e)=>setProposedIn(e.target.value)}/></label>
          <label>Correct check-out <input type="datetime-local" value={proposedOut} onChange={(e)=>setProposedOut(e.target.value)}/></label>
          <label className="people-correction-reason">Reason<textarea required minLength={10} maxLength={500} value={reason} onChange={(e)=>setReason(e.target.value)} placeholder="Explain the correction (10–500 characters)"/></label>
          <Button type="submit" disabled={saving || !attendance.length}>Submit for review</Button>
        </form>}
        {canReview && !openCorrections.length && <p className="people-intel-empty">No pending correction requests in your team.</p>}
        {canReview && openCorrections.map((item)=><article className="people-correction-item" key={item.id}><div className="people-correction-copy"><div className="employee-cell-with-avatar"><UserAvatar user={{ name: item.employeeName || "Employee", photoUrl: item.photoUrl }} className="table-avatar" /><strong>{item.employeeName} · {formatDate(item.date)}</strong></div><span>Current: {formatTime(item.currentCheckIn)} – {formatTime(item.currentCheckOut)}</span><span>Requested: {formatTime(item.proposedCheckIn || item.currentCheckIn)} – {formatTime(item.proposedCheckOut || item.currentCheckOut)}</span><p>{item.reason}</p></div><div className="people-correction-actions"><Button type="button" disabled={saving} onClick={()=>void reviewCorrection(item,"approve")}><Check size={15}/> Approve</Button><Button type="button" variant="secondary" disabled={saving} onClick={()=>void reviewCorrection(item,"reject")}><X size={15}/> Reject</Button></div></article>)}
        {!canReview && <div className="people-skill-list">{corrections.map((item)=><article key={item.id}><div><strong>{formatDate(item.date)} · {item.status}</strong><span>{item.reason}</span></div><span className="people-intel-muted">{item.reviewedAt ? formatDate(item.reviewedAt) : "Awaiting review"}</span></article>)}</div>}
      </section>
    </div>
  </div>;
}

function ShieldCheckIcon() { return <BrainCircuit size={15} aria-hidden="true"/>; }
*/
export {};
