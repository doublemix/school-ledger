export const WEEKDAY_OPTIONS = [
  { value: 0, label: "Sunday", shortLabel: "Sun" },
  { value: 1, label: "Monday", shortLabel: "Mon" },
  { value: 2, label: "Tuesday", shortLabel: "Tue" },
  { value: 3, label: "Wednesday", shortLabel: "Wed" },
  { value: 4, label: "Thursday", shortLabel: "Thu" },
  { value: 5, label: "Friday", shortLabel: "Fri" },
  { value: 6, label: "Saturday", shortLabel: "Sat" },
] as const;

export interface ScheduleDateSource {
  startDate: string;
  endDate?: string | null;
  weekdays: number[];
  exceptions: Array<{
    type: "add" | "remove" | "move";
    effectiveDate: string;
    originalDate?: string | null;
  }>;
}

export function parseIsoDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function formatWeekdaySummary(days: number[]) {
  const labels = WEEKDAY_OPTIONS.filter((option) => days.includes(option.value)).map(
    (option) => option.shortLabel
  );
  return labels.join(", ");
}

export function describeSchedule(schedule: {
  startDate: string;
  endDate?: string | null;
  timeOfDay?: string | null;
  weekdays: number[];
}) {
  const weekdaySummary = formatWeekdaySummary(schedule.weekdays);
  const dateSummary = schedule.endDate
    ? `${schedule.startDate} to ${schedule.endDate}`
    : `Starting ${schedule.startDate}`;

  return [weekdaySummary, schedule.timeOfDay, dateSummary]
    .filter(Boolean)
    .join(" • ");
}

export function generateScheduleDates(
  schedule: ScheduleDateSource,
  untilDate: string
) {
  const included = new Set<string>();
  const start = parseIsoDate(schedule.startDate);
  const endBoundary = parseIsoDate(
    schedule.endDate && schedule.endDate < untilDate ? schedule.endDate : untilDate
  );

  for (
    let cursor = start;
    cursor.getTime() <= endBoundary.getTime();
    cursor = addDays(cursor, 1)
  ) {
    if (schedule.weekdays.includes(cursor.getDay())) {
      included.add(toIsoDate(cursor));
    }
  }

  for (const exception of schedule.exceptions) {
    if (exception.type === "remove") {
      included.delete(exception.effectiveDate);
      continue;
    }

    if (exception.type === "move") {
      if (exception.originalDate) {
        included.delete(exception.originalDate);
      }
      if (exception.effectiveDate <= untilDate) {
        included.add(exception.effectiveDate);
      }
      continue;
    }

    if (exception.effectiveDate <= untilDate) {
      included.add(exception.effectiveDate);
    }
  }

  return [...included].sort();
}
