import type { ReactNode } from "react";
import {
  CalendarDays,
  BrainCircuit,
  ClipboardList,
  CircleHelp,
  Clock3,
  FileCheck2,
  FileText,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Users,
  UserRound,
  X,
} from "lucide-react";
import type { Section, User } from "../../types";
import { BrandMark } from "../ui/BrandMark";

export interface SidebarProps {
  user: User;
  section: Section;
  onNavigate: (section: Section) => void;
  onLogout: () => void;
  onHelp: () => void;
  onAccount: () => void;
  open: boolean;
  onClose: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function Sidebar({
  user,
  section,
  onNavigate,
  onLogout,
  onHelp,
  onAccount,
  open,
  onClose,
  collapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const items: Array<{ id: Section; label: string; icon: ReactNode; roles: User["role"][] }> = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard size={20} />, roles: ["ceo", "hr", "team_lead", "employee"] },
    { id: "intelligence", label: "People Intelligence", icon: <BrainCircuit size={20} />, roles: ["ceo", "hr", "team_lead", "employee"] },
    { id: "team_work", label: "Team Work", icon: <ClipboardList size={20} />, roles: ["ceo", "team_lead", "employee"] },
    { id: "applications", label: "Applications", icon: <FileCheck2 size={20} />, roles: ["ceo"] },
    {
      id: "employees",
      label: user.role === "ceo" || user.role === "hr" ? "People directory" : "My team",
      icon: <Users size={20} />,
      roles: ["ceo", "hr", "team_lead", "employee"],
    },
    { id: "profile", label: "My Profile", icon: <UserRound size={20} />, roles: ["ceo", "hr", "employee", "team_lead"] },
    { id: "attendance", label: "Attendance", icon: <Clock3 size={20} />, roles: ["ceo", "hr", "team_lead", "employee"] },
    { id: "leave", label: "Leave & Calendar", icon: <CalendarDays size={20} />, roles: ["ceo", "team_lead", "employee"] },
    { id: "payroll", label: "Payroll", icon: <FileText size={20} />, roles: ["ceo"] },
  ];

  return (
    <>
      <button
        className={`mobile-scrim ${open ? "scrim-visible" : ""}`}
        aria-label="Close navigation"
        onClick={onClose}
      />
      <aside className={`sidebar ${open ? "sidebar-open" : ""} ${collapsed ? "sidebar-collapsed" : ""}`}>
        <div className="sidebar-top">
          <BrandMark />
          {onToggleCollapse && (
            <button
              type="button"
              className="icon-button sidebar-collapse-btn"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Extend sidebar" : "Collapse sidebar"}
              title={collapsed ? "Extend sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
          )}
          <button className="icon-button mobile-close" onClick={onClose} aria-label="Close navigation">
            <X size={20} />
          </button>
        </div>
        <div className="sidebar-scroll">
          <nav className="side-nav" aria-label="Main navigation">
            <span className="nav-caption">WORKSPACE</span>
            {items
              .filter((item) => item.roles.includes(user.role))
              .map((item) => (
                <button
                  key={item.id}
                  className={`nav-item ${section === item.id ? "nav-active" : ""}`}
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  onClick={() => {
                    onNavigate(item.id);
                    onClose();
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
          </nav>
          {user.role === "ceo" && (
            <nav className="side-nav side-bottom" aria-label="Administration">
              <span className="nav-caption">ADMINISTRATION</span>
              <button
                className={`nav-item ${section === "audit" ? "nav-active" : ""}`}
                title={collapsed ? "Audit log" : undefined}
                aria-label="Audit log"
                onClick={() => {
                  onNavigate("audit");
                  onClose();
                }}
              >
                <ShieldCheck size={20} />
                <span>Audit log</span>
              </button>
            </nav>
          )}
        </div>
        <div className="sidebar-footer">
          <button
            className={`sidebar-action ${section === "settings" ? "sidebar-action-active" : ""}`}
            title={collapsed ? "Settings" : undefined}
            aria-label="Settings"
            onClick={() => {
              if (user.role === "ceo") onNavigate("settings");
              else onAccount();
              onClose();
            }}
          >
            <Settings size={19} />
            <span>Settings</span>
          </button>
          <button
            className="sidebar-action"
            title={collapsed ? "Help Center" : undefined}
            aria-label="Help Center"
            onClick={() => {
              onHelp();
              onClose();
            }}
          >
            <CircleHelp size={19} />
            <span>Help Center</span>
          </button>
          <button
            className="sidebar-action sidebar-logout"
            title={collapsed ? "Log Out" : undefined}
            aria-label="Log Out"
            onClick={onLogout}
          >
            <LogOut size={19} />
            <span>Log Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
