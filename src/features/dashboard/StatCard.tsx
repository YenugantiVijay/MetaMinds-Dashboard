import type { ReactNode } from "react";

export interface StatCardProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  detail: string;
  tone: string;
  className?: string;
  onClick?: () => void;
  children?: ReactNode;
}

export function StatCard({ label, value, icon, detail, tone, className = "", onClick, children }: StatCardProps) {
  const content = (
    <>
      <div className="stat-top">
        <span>{label}</span>
        <span className={`stat-icon ${tone}`}>{icon}</span>
      </div>
      <strong>{value}</strong>
      <p>{detail}</p>
      {children}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`stat-card stat-card-interactive ${className}`}
      >
        {content}
      </button>
    );
  }

  return <article className={`stat-card ${className}`}>{content}</article>;
}
