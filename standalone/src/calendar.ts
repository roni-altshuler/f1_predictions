// Adapted from RaceIQ website/src/lib/calendar.ts. Only user-selected watch days are exported.
import { calendarDate } from "./trackRecord.ts";
import { archiveYear, ids, title, years, type Race } from "./model.ts";
export type Reminder = { year: number; id: Race | null; day: string };
export function validReminder(r: Reminder) {
  return (
    years.includes(r.year) &&
    (r.id === null || (r.year === archiveYear && ids.includes(r.id))) &&
    calendarDate(r.day) !== null &&
    r.day >= "1900-01-01" &&
    r.day <= "9998-12-31"
  );
}
export function reminderTitle(r: Reminder) {
  return `${r.year} · ${r.id ? title(r.id) : "Season archive"}`;
}
function toIcsDate(day: string) {
  return day.replace(/-/g, "");
}
function toIcsUtc(d: Date) {
  const p = (n: number) => n.toString().padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}
function nextDay(day: string) {
  const dt = new Date(day + "T00:00:00Z");
  dt.setUTCDate(dt.getUTCDate() + 1);
  return toIcsDate(dt.toISOString().slice(0, 10));
}
export function buildWatchIcs(reminders: Reminder[], now = new Date()) {
  if (
    !reminders.length ||
    reminders.some((r) => !validReminder(r)) ||
    !Number.isFinite(+now)
  )
    throw Error("Invalid reminder");
  const stamps = new Set<string>();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RaceIQ//Personal watch days//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:RaceIQ watch days",
  ];
  for (const { day, id, year } of reminders) {
    const uid = `watch-${year}-${id ?? "archive"}-${toIcsDate(day)}@raceiq.invalid`;
    if (stamps.has(uid)) throw Error("Duplicate reminder");
    stamps.add(uid);
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + uid,
      "DTSTAMP:" + toIcsUtc(now),
      "DTSTART;VALUE=DATE:" + toIcsDate(day),
      "DTEND;VALUE=DATE:" + nextDay(day),
      `SUMMARY:RaceIQ watch day - ${year} ${id ? title(id) : "season archive"}`,
      "DESCRIPTION:Personal reminder only. No official race time is implied.",
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  if (lines.some((line) => new TextEncoder().encode(line).length > 75))
    throw Error("Calendar line too long");
  return lines.join("\r\n") + "\r\n";
}
