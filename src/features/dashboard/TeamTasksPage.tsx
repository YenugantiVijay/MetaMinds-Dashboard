import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CalendarClock, CheckCircle2, CircleAlert, ClipboardList, ListTodo, UserRound } from "lucide-react";
import type { NotifyFn, User } from "../../types";
import { api, formatDate } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { LoadingState } from "../../components/ui/LoadingState";
import { PageHeader } from "../../components/ui/PageHeader";
import { UserAvatar } from "../../components/ui/UserAvatar";

type TeamTask = {
  id: number; title: string; description: string; priority: "low" | "normal" | "high" | "urgent";
  status: "assigned" | "in_progress" | "blocked" | "completed"; dueDate: string; teamId: number;
  teamName: string; assigneeId: number; assigneeName: string; assigneeCode: string;
  createdAt: string; updatedAt: string;
};
type TeamMember = { id: number; name: string; employeeId: string; position: string; active: number; role: string };

export function TeamTasksPage({ user, notify }: { user: User; notify: NotifyFn }) {
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [today, setToday] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<TeamTask["priority"]>("normal");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [taskRows, policy, people] = await Promise.all([
        api<TeamTask[]>("/api/tasks"), api<{ today: string }>("/api/policy"),
        user.role === "team_lead" ? api<TeamMember[]>("/api/employees") : Promise.resolve([] as TeamMember[]),
      ]);
      setTasks(taskRows); setToday(policy.today);
      setDueDate((current) => current || policy.today);
      setMembers(people.filter((person) => person.active && person.role === "employee"));
      const firstMember = people.find((person) => person.role === "employee" && person.active);
      if (firstMember) setAssigneeId((current) => current || String(firstMember.id));
    } catch (error) { notify(error instanceof Error ? error.message : "Team work could not be loaded.", "error"); }
    finally { setLoading(false); }
  }, [notify, user.role]);

  useEffect(() => { void load(); }, [load]);

  async function createTask(event: FormEvent) {
    event.preventDefault(); setSaving(true);
    try {
      await api("/api/tasks", { method: "POST", body: JSON.stringify({ title, description, assigneeId: Number(assigneeId), dueDate, priority }) });
      setTitle(""); setDescription(""); notify("Task assigned. The team member has been notified."); await load();
    } catch (error) { notify(error instanceof Error ? error.message : "Task could not be assigned.", "error"); }
    finally { setSaving(false); }
  }

  async function updateStatus(task: TeamTask, status: TeamTask["status"]) {
    setSaving(true);
    try { await api(`/api/tasks/${task.id}/status`, { method: "POST", body: JSON.stringify({ status }) }); notify("Task progress updated."); await load(); }
    catch (error) { notify(error instanceof Error ? error.message : "Task status could not be updated.", "error"); }
    finally { setSaving(false); }
  }

  const openCount = tasks.filter((task) => task.status !== "completed").length;
  const blockedCount = tasks.filter((task) => task.status === "blocked").length;
  const overdueCount = tasks.filter((task) => task.status !== "completed" && task.dueDate < today).length;
  const canAssign = user.role === "team_lead";

  if (loading) return <div className="page-content"><LoadingState /></div>;
  return <div className="page-content team-work-page">
    <PageHeader title={canAssign ? "Team Work" : user.role === "ceo" ? "Company Work" : "My Work"}
      subtitle={canAssign ? "Assign clear, owned tasks to active members of your team and follow their progress." : user.role === "ceo" ? "Monitor assigned work across teams. Team Leads create and assign team tasks." : "Review your assigned work, due dates, and update progress."} />
    <div className="team-work-stats"><article><ListTodo size={18}/><strong>{openCount}</strong><span>Open tasks</span></article><article><CircleAlert size={18}/><strong>{blockedCount}</strong><span>Blocked</span></article><article><CalendarClock size={18}/><strong>{overdueCount}</strong><span>Past due</span></article></div>

    {canAssign && <section className="team-task-compose panel">
      <div className="panel-heading"><div><h2>Assign a task</h2><p>Each task has one accountable owner, a clear brief, priority, and due date.</p></div><ClipboardList size={19}/></div>
      {!members.length ? <p className="team-task-empty">No active employee members are assigned to your team yet. Ask the CEO to assign your team and members in People Directory.</p> :
      <form onSubmit={createTask} className="team-task-form">
        <label className="team-task-title">Task title<input required minLength={3} maxLength={140} value={title} onChange={(e)=>setTitle(e.target.value)} placeholder="What needs to be done?"/></label>
        <label>Owner<select required value={assigneeId} onChange={(e)=>setAssigneeId(e.target.value)}><option value="">Choose a team member</option>{members.map((member)=><option key={member.id} value={member.id}>{member.name} · {member.position}</option>)}</select></label>
        <label>Due date<input required type="date" min={today} value={dueDate} onChange={(e)=>setDueDate(e.target.value)}/></label>
        <label>Priority<select value={priority} onChange={(e)=>setPriority(e.target.value as TeamTask["priority"])}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
        <label className="team-task-description">Description<textarea required minLength={1} maxLength={2000} rows={3} value={description} onChange={(e)=>setDescription(e.target.value)} placeholder="Add context, expectations, or what ‘done’ looks like."/></label>
        <Button type="submit" disabled={saving || !assigneeId}><UserRound size={16}/> Assign task</Button>
      </form>}
    </section>}

    <section className="team-task-list panel">
      <div className="panel-heading"><div><h2>{canAssign ? "Team task board" : user.role === "ceo" ? "All team tasks" : "Assigned to me"}</h2><p>{tasks.length} {tasks.length === 1 ? "task" : "tasks"} visible in your role</p></div><CheckCircle2 size={19}/></div>
      {tasks.length ? <div className="team-task-cards">{tasks.map((task)=><article className={`team-task-card task-${task.status}`} key={task.id}>
        <div className="team-task-card-top"><div><span className={`task-priority priority-${task.priority}`}>{task.priority}</span><span className="team-task-team">{task.teamName}</span></div><span className={`task-status status-${task.status}`}>{task.status.replace("_"," ")}</span></div>
        <h3>{task.title}</h3><p>{task.description}</p>
        <div className="team-task-meta">
          <span className="inline-avatar-meta">
            {user.role === "employee" ? (
              <>
                <UserRound size={14} /> Assigned by Team Lead
              </>
            ) : (
              <>
                <UserAvatar user={{ name: task.assigneeName }} className="tiny-avatar" />
                {task.assigneeName}
              </>
            )}
          </span>
          <span><CalendarClock size={14}/>Due {formatDate(task.dueDate)}{task.status !== "completed" && task.dueDate < today ? " · overdue" : ""}</span>
        </div>
        {task.status !== "completed" && user.role !== "ceo" && (user.role === "team_lead" || task.assigneeCode === user.employeeId) && <label className="task-status-control">Progress<select disabled={saving} value={task.status} onChange={(e)=>void updateStatus(task,e.target.value as TeamTask["status"])}><option value="assigned">Assigned</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="completed">Completed</option></select></label>}
      </article>)}</div> : <EmptyState title={canAssign ? "No team tasks yet" : "No assigned work"} detail={canAssign ? "Create the first task above to give a teammate clear ownership and a due date." : user.role === "ceo" ? "Team leads can create and assign tasks to their active team members." : "Tasks assigned to you will appear here."} icon={<ClipboardList size={22}/>} />}
    </section>
  </div>;
}
