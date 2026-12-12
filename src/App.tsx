import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Check, X } from "lucide-react";

import type { User, Section } from "./types";
import { sectionTitles } from "./types";
import { api } from "./services/api";

import { BrandMark, LoadingState } from "./components/ui";
import {
  Sidebar,
  Topbar,
  NotificationsPanel,
  AccountPanel,
  HelpPanel,
  EmailStatusPanel,
} from "./components/layout";

import {
  Login,
  Register,
  Activate,
  PasswordReset,
  ApplicationSubmittedScreen,
} from "./features/auth";

import { Overview } from "./features/dashboard";
// import { PeopleIntelligencePage } from "./features/dashboard/PeopleIntelligencePage";
import { TeamTasksPage } from "./features/dashboard/TeamTasksPage";
import { ApplicationsPage } from "./features/applications";
import { DirectoryPage } from "./features/employees";
import { EmployeeProfilePage } from "./features/employees/EmployeeProfilePage";
import { AttendancePage } from "./features/attendance";
import { ManageLeavePage } from "./features/leave/ManageLeavePage";
import { EmployeeLeavePage } from "./features/leave/EmployeeLeavePage";
// import { PayrollPage } from "./features/payroll";
import { SettingsPage } from "./features/settings";
import { AuditPage } from "./features/audit";

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [section, setSection] = useState<Section>("overview");
  const [candidateInviteToken, setCandidateInviteToken] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("invite") || window.sessionStorage.getItem("metaminds-candidate-invite") || "";
  });
  const [submission, setSubmission] = useState<{
    reference: string;
    email: string;
    fullName: string;
    position: string;
    emailQueued: boolean;
  } | null>(null);
  const [prefilledIdentifier, setPrefilledIdentifier] = useState("");
  const [activationComplete, setActivationComplete] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetComplete, setResetComplete] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<{ text: string; kind: "success" | "error" } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem("metaminds-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [emailConfigured, setEmailConfigured] = useState<boolean | null>(null);

  const activationToken = useMemo(
    () => new URLSearchParams(window.location.search).get("activate") || "",
    [],
  );
  const resetToken = useMemo(
    () => new URLSearchParams(window.location.search).get("reset") || "",
    [],
  );

  useEffect(() => {
    if (!candidateInviteToken) return;
    window.sessionStorage.setItem("metaminds-candidate-invite", candidateInviteToken);
    const cleanUrl = new URL(window.location.href);
    if (cleanUrl.searchParams.has("invite")) {
      cleanUrl.searchParams.delete("invite");
      window.history.replaceState({}, "", `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
    }
  }, [candidateInviteToken]);

  function clearCandidateInvite() {
    window.sessionStorage.removeItem("metaminds-candidate-invite");
    setCandidateInviteToken("");
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("invite");
    window.history.replaceState({}, "", `${cleanUrl.pathname}${cleanUrl.search}${cleanUrl.hash}`);
  }

  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string, kind: "success" | "error" = "success") => {
    setToast({ text: message, kind });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4200);
  }, []);

  const updatePhotoUrl = useCallback((photoUrl: string | null) => {
    setUser((current) => (current ? { ...current, photoUrl } : current));
  }, []);

  const refreshHeaderStatus = useCallback(() => {
    if (!user) return;
    api<Array<{ readAt: string | null }>>("/api/notifications")
      .then((items) => setUnreadCount(items.filter((item) => !item.readAt).length))
      .catch(() => {});
    api<{ emailConfigured: boolean }>("/api/health")
      .then((res) => setEmailConfigured(res.emailConfigured))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    refreshHeaderStatus();
    const timer = window.setInterval(refreshHeaderStatus, 30000);
    return () => window.clearInterval(timer);
  }, [user, section, refreshHeaderStatus]);

  useEffect(() => {
    api<{ user: User | null; csrfToken: string }>("/api/auth/me")
      .then((result) => {
        setUser(result.user);
        setLoading(false);
      })
      .catch((caught) => {
        setError(caught instanceof Error ? caught.message : "Portal could not be reached.");
        setLoading(false);
      });
  }, []);

  async function login(identifier: string, password: string) {
    const result = await api<{ user: User; csrfToken: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    });
    setUser(result.user);
    setSection("overview");
  }

  async function logout() {
    try {
      await api("/api/auth/logout", { method: "POST", body: JSON.stringify({}) });
      setUser(null);
      const session = await api<{ csrfToken: string }>("/api/auth/me");
      if (!session.csrfToken) {
        throw new Error(
          "A new sign-in session could not be prepared. Refresh the page and try again.",
        );
      }
      notify("You have signed out.");
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : "Unable to sign out.", "error");
    }
  }

  if (loading) {
    return (
      <div className="launch-loading">
        <BrandMark />
        <LoadingState />
      </div>
    );
  }

  if (activationToken && !activationComplete) {
    return <Activate token={activationToken} onDone={() => setActivationComplete(true)} />;
  }

  if (resetToken && !resetComplete) {
    return (
      <PasswordReset
        token={resetToken}
        onDone={() => {
          setResetComplete(true);
          void api<{ user: User | null }>("/api/auth/me").then((result) => setUser(result.user));
        }}
        onBack={() => {
          setResetComplete(true);
          void api<{ user: User | null }>("/api/auth/me").then((result) => setUser(result.user));
        }}
      />
    );
  }

  if (submission) {
    return (
      <ApplicationSubmittedScreen
        submission={submission}
        onProceedToLogin={(approvedId) => {
          if (approvedId) {
            setPrefilledIdentifier(approvedId);
          } else if (submission.email) {
            setPrefilledIdentifier(submission.email);
          }
          setSubmission(null);
        }}
      />
    );
  }

  if (candidateInviteToken && !submission) {
    return <Register
      inviteToken={candidateInviteToken}
      onBack={clearCandidateInvite}
      onSubmitted={(sub) => {
        void api("/api/auth/logout", { method: "POST", body: JSON.stringify({}) }).catch(() => undefined);
        setUser(null);
        clearCandidateInvite();
        setSubmission(sub);
      }}
    />;
  }

  if (!user) {
    return resetMode ? (
      <PasswordReset onDone={() => setResetMode(false)} onBack={() => setResetMode(false)} />
    ) : (
      <>
        <Login
          onLogin={login}
          onForgot={() => setResetMode(true)}
          initialIdentifier={prefilledIdentifier}
        />
        {error && (
          <div className="toast toast-error" role="alert">
            {error}
          </div>
        )}
      </>
    );
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <Sidebar
        user={user}
        section={section}
        onNavigate={setSection}
        onLogout={() => void logout()}
        onHelp={() => setHelpOpen(true)}
        onAccount={() => setSection("profile")}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => {
          setSidebarCollapsed((prev) => {
            const next = !prev;
            try {
              window.localStorage.setItem("metaminds-sidebar-collapsed", String(next));
            } catch {
              // ignore storage errors
            }
            return next;
          });
        }}
      />
      <main className="main-area">
        <Topbar
          user={user}
          title={sectionTitles[section]}
          unreadCount={unreadCount}
          emailConfigured={emailConfigured}
          onMenu={() => setMenuOpen(true)}
          onNotifications={() => setNotificationsOpen(true)}
          onNavigate={setSection}
          onAccount={() => setSection("profile")}
          onLogout={() => void logout()}
        />
        {section === "overview" && <Overview user={user} notify={notify} onNavigate={setSection} />}
        {/* {section === "intelligence" && <PeopleIntelligencePage user={user} notify={notify} />} */}
        {section === "team_work" && <TeamTasksPage user={user} notify={notify} />}
        {section === "applications" && user.role === "ceo" && (
          <ApplicationsPage notify={notify} />
        )}
        {section === "employees" && <DirectoryPage user={user} notify={notify} />}
        {section === "profile" && <EmployeeProfilePage user={user} notify={notify} onPhotoChange={updatePhotoUrl} />}
        {section === "attendance" && <AttendancePage user={user} notify={notify} />}
        {section === "leave" && (user.role === "employee" ? <EmployeeLeavePage user={user} notify={notify} /> : <ManageLeavePage user={user} notify={notify} />)}
        {/* {section === "payroll" && user.role === "ceo" && <PayrollPage />} */}
        {section === "settings" && user.role === "ceo" && <SettingsPage notify={notify} />}
        {section === "audit" && user.role === "ceo" && <AuditPage notify={notify} />}
      </main>
      {notificationsOpen && (
        <NotificationsPanel
          onClose={() => {
            setNotificationsOpen(false);
            refreshHeaderStatus();
          }}
          notify={notify}
          userRole={user.role}
          onNavigate={setSection}
          onUpdated={setUnreadCount}
        />
      )}
      {messagesOpen && <EmailStatusPanel onClose={() => setMessagesOpen(false)} notify={notify} />}
      {helpOpen && <HelpPanel onClose={() => setHelpOpen(false)} />}
      {accountOpen && <AccountPanel user={user} onClose={() => setAccountOpen(false)} />}
      {toast && (
        <div className={`toast ${toast.kind === "error" ? "toast-error" : ""}`} role="status">
          {toast.kind === "error" ? <X size={17} /> : <Check size={17} />}
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default App;
