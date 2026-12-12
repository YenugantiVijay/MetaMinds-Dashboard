import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Building2,
  ChevronDown,
  LogOut,
  MailCheck,
  MailWarning,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import type { Section, User } from "../../types";
import { api, shortEmployeeId } from "../../services/api";
import { UserAvatar } from "../ui/UserAvatar";

export interface TopbarProps {
  user: User;
  title: string;
  unreadCount?: number;
  emailConfigured?: boolean | null;
  onMenu: () => void;
  onNotifications: () => void;
  onMessages?: () => void;
  onNavigate: (section: Section) => void;
  onAccount: () => void;
  onLogout: () => void;
}

type DirectoryQuickPerson = {
  id: number;
  name: string;
  employeeId: string;
  position: string | null;
  department: string | null;
};

function portalMeta(role: User["role"]) {
  if (role === "ceo") return { label: "Executive Portal", tone: "tone-ceo", title: "Chief Executive Officer" };
  if (role === "hr") return { label: "HR Portal", tone: "tone-hr", title: "Human Resources" };
  if (role === "team_lead") return { label: "Team Lead Portal", tone: "tone-lead", title: "Team Lead" };
  return { label: "Employee Portal", tone: "tone-emp", title: "Employee" };
}

function formattedDisplayName(user: User): string {
  if (user.role === "ceo" && user.name.toLowerCase() === "ceo") return "CEO";
  return user.name;
}

export function Topbar({
  user,
  title,
  unreadCount = 0,
  emailConfigured,
  onMenu,
  onNotifications,
  onNavigate,
  onAccount,
  onLogout,
}: TopbarProps) {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [peopleList, setPeopleList] = useState<DirectoryQuickPerson[]>([]);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const portal = portalMeta(user.role);
  const displayName = formattedDisplayName(user);
  const positionTitle = user.position || portal.title;
  const branchLabel = user.branch || "Head Office";
  const shortId = shortEmployeeId(user.employeeId);

  useEffect(() => {
    let active = true;
    api<DirectoryQuickPerson[]>("/api/employees")
      .then((rows) => {
        if (active && Array.isArray(rows)) setPeopleList(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user.id, user.role]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setSearchOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
        searchInputRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleShortcut);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleShortcut);
    };
  }, []);

  const destinations: Array<{ label: string; hint: string; section: Section; roles: User["role"][] }> = [
    { label: "Overview", hint: "Dashboard & KPIs", section: "overview", roles: ["ceo", "hr", "team_lead", "employee"] },
    { label: "Team Work", hint: "Tasks & deliverables", section: "team_work", roles: ["ceo", "hr", "team_lead", "employee"] },
    {
      label: user.role === "ceo" || user.role === "hr" ? "People directory" : "My team",
      hint: user.role === "ceo" ? "Teams & access control" : "Staff & departments",
      section: "employees",
      roles: ["ceo", "hr", "team_lead", "employee"],
    },
    { label: "My Profile", hint: "Personal info & photo", section: "profile", roles: ["ceo", "hr", "employee", "team_lead"] },
    { label: "Attendance", hint: "Logs & corrections", section: "attendance", roles: ["ceo", "hr", "team_lead", "employee"] },
    { label: "Leave & Calendar", hint: "Holidays & time off", section: "leave", roles: ["ceo", "team_lead", "employee"] },
    { label: "Applications", hint: "Invites & KYC review", section: "applications", roles: ["ceo"] },
    { label: "Company settings", hint: "Policy, branch & SMTP", section: "settings", roles: ["ceo"] },
    { label: "Audit log", hint: "Security activity", section: "audit", roles: ["ceo"] },
  ];

  const normalizedQuery = query.trim().toLowerCase();
  const pageResults = destinations.filter(
    (item) =>
      item.roles.includes(user.role) &&
      (!normalizedQuery ||
        item.label.toLowerCase().includes(normalizedQuery) ||
        item.hint.toLowerCase().includes(normalizedQuery)),
  );
  const matchingPeople = normalizedQuery
    ? peopleList
        .filter((person) =>
          `${person.name} ${person.employeeId} ${person.position || ""} ${person.department || ""}`
            .toLowerCase()
            .includes(normalizedQuery),
        )
        .slice(0, 4)
    : [];

  function openDestination(section: Section) {
    onNavigate(section);
    setSearchOpen(false);
    setQuery("");
  }

  return (
    <header className="topbar topbar-modern">
      <div className="topbar-left">
        <button className="icon-button menu-toggle" onClick={onMenu} aria-label="Open navigation">
          <Menu size={19} />
        </button>
        <div className="topbar-title-stack">
          <span className="topbar-title">{title}</span>
          <div className="topbar-context-pills" aria-label="Portal context">
            <span className={`topbar-portal-pill ${portal.tone}`}>
              <ShieldCheck size={12} />
              {portal.label}
            </span>
            <span className="topbar-ctx-chip" title="Company branch">
              <Building2 size={12} />
              {branchLabel}
            </span>
            {user.department && (
              <span className="topbar-ctx-chip" title="Department">
                <BriefcaseBusiness size={12} />
                {user.department}
              </span>
            )}
            {shortId && (
              <span className="topbar-ctx-chip is-id" title={`Employee ID: ${user.employeeId}`}>
                {shortId}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="topbar-actions">
        <div ref={searchRef} className={`topbar-search-wrap ${searchOpen ? "search-active" : ""}`}>
          <button
            className="icon-button mobile-search-toggle"
            aria-label="Search workspace"
            onClick={() => setSearchOpen((open) => !open)}
          >
            <Search size={17} />
          </button>
          <label className="search-box search-box-modern">
            <Search size={15} />
            <input
              ref={searchInputRef}
              aria-label="Search workspace pages"
              placeholder="Search workspace..."
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(event) => {
                setQuery(event.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") setSearchOpen(false);
                if (event.key === "Enter" && pageResults[0]) openDestination(pageResults[0].section);
              }}
            />
            <kbd className="search-kbd" aria-hidden="true">Ctrl K</kbd>
          </label>
          {searchOpen && (
            <div className="search-results search-results-modern" role="listbox" aria-label="Workspace pages">
              {pageResults.length > 0 && (
                <>
                  <div className="search-group-caption">Workspace</div>
                  {pageResults.map((item) => (
                    <button
                      key={item.section}
                      role="option"
                      aria-selected="false"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => openDestination(item.section)}
                    >
                      <span className="search-item-label">
                        <strong>{item.label}</strong>
                        <small>{item.hint}</small>
                      </span>
                      <ArrowUpRight size={14} />
                    </button>
                  ))}
                </>
              )}
              {matchingPeople.length > 0 && (
                <>
                  <div className="search-group-caption">People</div>
                  {matchingPeople.map((person) => (
                    <button
                      key={person.id}
                      role="option"
                      aria-selected="false"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => openDestination("employees")}
                    >
                      <span className="search-item-label">
                        <strong>{person.name}</strong>
                        <small>
                          {person.employeeId}
                          {person.department ? ` · ${person.department}` : ""}
                        </small>
                      </span>
                      <Users size={14} />
                    </button>
                  ))}
                </>
              )}
              {pageResults.length === 0 && matchingPeople.length === 0 && (
                <span>No matching workspace pages or people</span>
              )}
            </div>
          )}
        </div>

        {user.role === "ceo" && typeof emailConfigured === "boolean" && (
          <button
            type="button"
            className={`topbar-mail-chip ${emailConfigured ? "is-ready" : "is-pending"}`}
            onClick={() => onNavigate("settings")}
            title={emailConfigured ? "SMTP mail delivery active" : "Click to configure SMTP email delivery"}
          >
            {emailConfigured ? <MailCheck size={14} /> : <MailWarning size={14} />}
            <span>{emailConfigured ? "Mail Ready" : "SMTP Setup"}</span>
          </button>
        )}

        <button
          className={`icon-button topbar-bell-btn ${unreadCount > 0 ? "has-unread" : ""}`}
          onClick={onNotifications}
          aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
          title={unreadCount > 0 ? `${unreadCount} unread notification(s)` : "Notifications"}
        >
          <Bell size={18} />
          {unreadCount > 0 && (
            <span className="notification-badge-count">{unreadCount > 9 ? "9+" : unreadCount}</span>
          )}
        </button>

        <span className="topbar-separator" />

        <div ref={profileRef} className="profile-menu-wrap">
          <button
            className="profile-trigger profile-capsule profile-capsule-modern"
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen((open) => !open)}
            aria-label="User profile menu"
          >
            <span className="profile-avatar-dot-wrap">
              <UserAvatar user={{ name: displayName, photoUrl: user.photoUrl }} className="topbar-avatar profile-capsule-avatar" />
              <i className="profile-online-dot" aria-hidden="true" />
            </span>
            <div className="profile-capsule-meta">
              <span className="profile-capsule-name">{displayName}</span>
              <span className="profile-capsule-role">
                {positionTitle}
                {user.department ? ` · ${user.department}` : ""}
              </span>
            </div>
            <ChevronDown size={14} className="profile-capsule-arrow" />
          </button>
          {profileOpen && (
            <div className="profile-menu profile-menu-modern">
              <div className="profile-menu-identity">
                <strong>{displayName}</strong>
                <small>{user.email}</small>
                <div className="profile-menu-tags">
                  <span>{portal.label}</span>
                  <span>{branchLabel}</span>
                  {user.department && <span>{user.department}</span>}
                  {user.employeeId && <span>{user.employeeId}</span>}
                </div>
              </div>
              <button
                onClick={() => {
                  onAccount();
                  setProfileOpen(false);
                }}
              >
                <UserRound size={15} /> My account
              </button>
              {user.role === "ceo" && (
                <button
                  onClick={() => {
                    onNavigate("settings");
                    setProfileOpen(false);
                  }}
                >
                  <Settings size={15} /> Company settings
                </button>
              )}
              <button
                className="profile-logout"
                onClick={() => {
                  onLogout();
                  setProfileOpen(false);
                }}
              >
                <LogOut size={15} /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
