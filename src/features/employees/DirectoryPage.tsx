import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Search, ShieldCheck, Users } from "lucide-react";
import type { NotifyFn, User } from "../../types";
import { api } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { LoadingState } from "../../components/ui/LoadingState";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatusPill } from "../../components/ui/StatusPill";
import { UserAvatar } from "../../components/ui/UserAvatar";
import { EmployeeAttendanceDetail } from "./EmployeeAttendanceDetail";

export interface DirectoryPageProps {
  user: User;
  notify: NotifyFn;
}

export function DirectoryPage({ user, notify }: DirectoryPageProps) {
  const [rows, setRows] = useState<
    Array<{
      id: number;
      name: string;
      employeeId: string;
      role: string;
      employmentType: string;
      position: string;
      department: string | null;
      team: string | null;
      active: number;
      photoUrl?: string | null;
    }>
  >([]);
  const [teams, setTeams] = useState<Array<{ id: number; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [teamName, setTeamName] = useState("");
  const [selectedTeam, setSelectedTeam] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [role, setRole] = useState("employee");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [people, teamData] = await Promise.all([
        api<typeof rows>("/api/employees"),
        api<typeof teams>("/api/teams"),
      ]);
      setRows(people);
      setTeams(teamData);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not load people.", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter((row) =>
    `${row.name} ${row.employeeId} ${row.position} ${row.department ?? ""}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  async function createTeam(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/api/teams", { method: "POST", body: JSON.stringify({ name: teamName }) });
      setTeamName("");
      notify("Team created.");
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to create team.", "error");
    }
  }

  async function assign(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/api/teams/assign", {
        method: "POST",
        body: JSON.stringify({
          teamId: Number(selectedTeam),
          employeeId: Number(selectedEmployee),
          role,
        }),
      });
      notify("Team membership and access role updated.");
      await load();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to assign team member.", "error");
    }
  }

  return (
    <div className="page-content">
      <PageHeader
        title={user.role === "ceo" || user.role === "hr" ? "People directory" : "My team"}
        subtitle={user.role === "ceo" ? "The CEO creates teams and appoints Team Leads here. Team Leads then assign work to their active team members." : user.role === "hr" ? "Review the employee directory and authorized attendance access for all active people." : "Your assigned team and its active members. Ask the CEO to change team membership or Team Lead assignments."}
        action={
          <span className="count-chip">
            {rows.length} {rows.length === 1 ? "person" : "people"}
          </span>
        }
      />
      <div className="directory-toolbar">
        <label className="search-box directory-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, ID, or department"
          />
        </label>
      </div>
      {user.role === "ceo" && (
        <div className="dir-admin-grid">
          <form className="panel dir-admin-card" onSubmit={createTeam}>
            <div className="dir-admin-head">
              <div className="dir-admin-title">
                <span className="dir-admin-icon tone-blue">
                  <Users size={18} />
                </span>
                <div>
                  <h2>Create a team</h2>
                  <p>Organize departments into groups led by Team Leads</p>
                </div>
              </div>
              <span className="count-chip">{teams.length} teams</span>
            </div>
            <div className="dir-admin-fields">
              <label className="dir-field">
                <span>Team name</span>
                <div className="dir-inline-action">
                  <input
                    required
                    minLength={2}
                    value={teamName}
                    onChange={(event) => setTeamName(event.target.value)}
                    placeholder="e.g. Platform Engineering"
                  />
                  <Button type="submit">Create team</Button>
                </div>
              </label>
            </div>
          </form>

          <form className="panel dir-admin-card" onSubmit={assign}>
            <div className="dir-admin-head">
              <div className="dir-admin-title">
                <span className="dir-admin-icon tone-green">
                  <ShieldCheck size={18} />
                </span>
                <div>
                  <h2>Assign access</h2>
                  <p>Appoint a Team Lead or transfer a member between teams</p>
                </div>
              </div>
            </div>
            <div className="dir-assign-fields">
              <label className="dir-field">
                <span>Team</span>
                <select required value={selectedTeam} onChange={(event) => setSelectedTeam(event.target.value)}>
                  <option value="">Choose team</option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="dir-field">
                <span>Person</span>
                <select
                  required
                  value={selectedEmployee}
                  onChange={(event) => setSelectedEmployee(event.target.value)}
                >
                  <option value="">Choose person</option>
                  {rows.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="dir-field">
                <span>Role access</span>
                <select value={role} onChange={(event) => setRole(event.target.value)}>
                  <option value="employee">Employee access</option>
                  <option value="team_lead">Team Lead access</option>
                  <option value="hr">HR access</option>
                </select>
              </label>
              <div className="dir-field dir-field-submit">
                <span>&nbsp;</span>
                <Button type="submit" disabled={!teams.length || !rows.length}>
                  Assign access
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}
      <section className="panel table-panel">
        {loading ? (
          <LoadingState />
        ) : filtered.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Employee ID</th>
                  <th>Employment type</th>
                  <th>Position</th>
                  <th>Department</th>
                  <th>Team</th>
                  <th>Portal role</th>
                  <th>Account</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <button className="table-person" onClick={() => setSelectedEmployeeId(person.id)}>
                        <UserAvatar
                          user={{ name: person.name, photoUrl: person.photoUrl }}
                          className="tiny-avatar"
                        />
                        <span>
                          <strong>{person.name}</strong>
                        </span>
                      </button>
                    </td>
                    <td className="muted-cell">{person.employeeId}</td>
                    <td className="capitalize">{person.employmentType}</td>
                    <td>{person.position}</td>
                    <td>{person.department || "—"}</td>
                    <td>{person.team || "—"}</td>
                    <td>{person.role === "team_lead" ? "Team Lead" : person.role === "ceo" ? "CEO" : person.role === "hr" ? "HR" : "Employee"}</td>
                    <td>
                      <StatusPill status={person.active ? "active" : "activation pending"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No matching employee records"
            detail="Applications create employee records only after authorized approval."
            icon={<Users size={22} />}
          />
        )}
      </section>
      {selectedEmployeeId && (
        <EmployeeAttendanceDetail
          employeeId={selectedEmployeeId}
          onClose={() => setSelectedEmployeeId(null)}
          onEmployeeChange={setSelectedEmployeeId}
        />
      )}
    </div>
  );
}
