"use client";

import { useState } from "react";

const MONTHS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
] as const;

const CURRENT_YEAR = new Date().getFullYear();
const MIN_YEAR = 1900;
const YEARS = Array.from(
  { length: CURRENT_YEAR - MIN_YEAR + 1 },
  (_, i) => String(CURRENT_YEAR - i)
);
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0"));

interface DateOfBirthSelectProps {
  id: string;
  value: string; // "YYYY-MM-DD" or ""
  onChange: (value: string) => void;
  className: string;
}

// Selects (rather than a native date input) so picking a month doesn't
// require scrolling through a native calendar/spinner widget. Each part is
// tracked in local state — deriving it fresh from `value` every render would
// lose a partial selection, since `onChange` (and so the `value` prop) only
// updates once all three parts are chosen.
export default function DateOfBirthSelect({
  id,
  value,
  onChange,
  className,
}: DateOfBirthSelectProps) {
  const [initialYear = "", initialMonth = "", initialDay = ""] = value
    ? value.split("-")
    : [];
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [day, setDay] = useState(initialDay);

  function update(next: Partial<{ year: string; month: string; day: string }>) {
    const nextYear = next.year ?? year;
    const nextMonth = next.month ?? month;
    const nextDay = next.day ?? day;
    if (next.year !== undefined) setYear(next.year);
    if (next.month !== undefined) setMonth(next.month);
    if (next.day !== undefined) setDay(next.day);
    onChange(
      nextYear && nextMonth && nextDay ? `${nextYear}-${nextMonth}-${nextDay}` : ""
    );
  }

  return (
    <div className="grid grid-cols-[2fr_1fr_1.2fr] gap-2">
      <select
        id={`${id}-month`}
        aria-label="Month"
        className={`${className} min-w-0`}
        required
        value={month}
        onChange={(e) => update({ month: e.target.value })}
      >
        <option value="" disabled>
          Month
        </option>
        {MONTHS.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>
      <select
        id={`${id}-day`}
        aria-label="Day"
        className={`${className} min-w-0`}
        required
        value={day}
        onChange={(e) => update({ day: e.target.value })}
      >
        <option value="" disabled>
          Day
        </option>
        {DAYS.map((d) => (
          <option key={d} value={d}>
            {Number(d)}
          </option>
        ))}
      </select>
      <select
        id={`${id}-year`}
        aria-label="Year"
        className={`${className} min-w-0`}
        required
        value={year}
        onChange={(e) => update({ year: e.target.value })}
      >
        <option value="" disabled>
          Year
        </option>
        {YEARS.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}
