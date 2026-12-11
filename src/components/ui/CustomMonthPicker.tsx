import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr",
  "May", "Jun", "Jul", "Aug",
  "Sep", "Oct", "Nov", "Dec",
];

const FULL_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export interface CustomMonthPickerProps {
  value: string; // YYYY-MM
  onChange: (month: string) => void;
  align?: "left" | "right";
  compact?: boolean;
}

export function CustomMonthPicker({
  value,
  onChange,
  align = "right",
  compact = false,
}: CustomMonthPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => {
    const match = /^(\d{4})-(\d{2})$/.exec(value || "");
    if (match) {
      return { year: Number(match[1]), monthIdx: Math.max(0, Math.min(11, Number(match[2]) - 1)) };
    }
    const now = new Date();
    return { year: now.getFullYear(), monthIdx: now.getMonth() };
  }, [value]);

  const [viewYear, setViewYear] = useState(parsed.year);

  useEffect(() => {
    setViewYear(parsed.year);
  }, [parsed.year]);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    if (isOpen) {
      document.addEventListener("mousedown", handlePointerDown);
      document.addEventListener("keydown", handleEscape);
    }
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const displayLabel = `${FULL_MONTHS[parsed.monthIdx]} ${parsed.year}`;

  function chooseMonth(monthIdx: number) {
    const formatted = `${viewYear}-${String(monthIdx + 1).padStart(2, "0")}`;
    onChange(formatted);
    setIsOpen(false);
  }

  return (
    <div ref={containerRef} className="cmp-wrap">
      <button
        type="button"
        className={`cmp-trigger ${compact ? "is-compact" : ""} ${isOpen ? "is-open" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={`Select month: ${displayLabel}`}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <CalendarDays size={15} className="cmp-icon" />
        <span>{displayLabel}</span>
        <ChevronDown size={14} className="cmp-caret" />
      </button>

      {isOpen && (
        <div
          className={`cmp-popover ${align === "left" ? "align-left" : "align-right"}`}
          role="dialog"
          aria-label="Month picker"
        >
          <div className="cmp-year-bar">
            <button
              type="button"
              className="cmp-year-btn"
              onClick={() => setViewYear((y) => y - 1)}
              aria-label="Previous year"
            >
              <ChevronLeft size={15} />
            </button>
            <strong>{viewYear}</strong>
            <button
              type="button"
              className="cmp-year-btn"
              onClick={() => setViewYear((y) => y + 1)}
              aria-label="Next year"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="cmp-months-grid">
            {SHORT_MONTHS.map((label, idx) => {
              const iso = `${viewYear}-${String(idx + 1).padStart(2, "0")}`;
              const isSelected = iso === value;
              const isCurrent = iso === currentMonthStr;
              return (
                <button
                  key={label}
                  type="button"
                  className={`cmp-month-cell ${isSelected ? "is-selected" : ""} ${isCurrent && !isSelected ? "is-current" : ""}`}
                  onClick={() => chooseMonth(idx)}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="cmp-footer">
            <button
              type="button"
              className="cmp-this-month"
              onClick={() => {
                onChange(currentMonthStr);
                setIsOpen(false);
              }}
            >
              This month
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
