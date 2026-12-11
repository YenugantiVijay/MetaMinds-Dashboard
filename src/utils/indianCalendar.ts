const FIXED_INDIAN_PUBLIC_HOLIDAYS: Record<string, string> = {
  "01-26": "Republic Day",
  "08-15": "Independence Day",
  "10-02": "Mahatma Gandhi Jayanti",
  "12-25": "Christmas",
};

export type CalendarDayClassification = {
  weekday: string;
  dayNum: number;
  isOff: boolean;
  holidayName: string | null;
  offReason: "holiday" | "sunday" | "second_saturday" | null;
};

export function classifyIndianCalendarDay(
  iso: string,
  holidayMap: Map<string, string>,
): CalendarDayClassification {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekday = dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  const day = dt.getUTCDay();

  const configuredHoliday = holidayMap.get(iso) ?? null;
  if (configuredHoliday) {
    return { weekday, dayNum: d, isOff: true, holidayName: configuredHoliday, offReason: "holiday" };
  }

  const mmdd = iso.slice(5);
  const fixedHoliday = FIXED_INDIAN_PUBLIC_HOLIDAYS[mmdd] ?? null;
  if (fixedHoliday) {
    return { weekday, dayNum: d, isOff: true, holidayName: fixedHoliday, offReason: "holiday" };
  }

  if (day === 0) {
    return { weekday, dayNum: d, isOff: true, holidayName: "Sunday (Weekly off)", offReason: "sunday" };
  }

  if (day === 6 && d >= 8 && d <= 14) {
    return {
      weekday,
      dayNum: d,
      isOff: true,
      holidayName: "Second Saturday (Weekly off)",
      offReason: "second_saturday",
    };
  }

  return { weekday, dayNum: d, isOff: false, holidayName: null, offReason: null };
}
