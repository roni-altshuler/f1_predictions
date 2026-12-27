import { summarize } from "./trackRecord.ts";

// Only pre-existing RaceIQ navigation keys, deliberately independent of calendar order.
// A route is not an assertion that a particular weekend was held, or at which venue.
export const archiveYear = 2026;
export const years = Array.from({ length: 15 }, (_, i) => archiveYear - i);
export const ids = [
  "abu-dhabi",
  "australia",
  "austria",
  "azerbaijan",
  "bahrain",
  "belgium",
  "brazil",
  "canada",
  "china",
  "great-britain",
  "hungary",
  "italy",
  "japan",
  "las-vegas",
  "madrid",
  "mexico",
  "miami",
  "monaco",
  "netherlands",
  "qatar",
  "singapore",
  "spain",
  "united-states",
] as const;
export type Race = (typeof ids)[number];
export const title = (id: Race) =>
  id.replace(
    /(^|-)([a-z])/g,
    (_, sep, ch) => (sep ? " " : "") + ch.toUpperCase(),
  );
export const raceViews = [
  "results",
  "pre-race",
  "circuit",
  "replay",
  "strategy",
  "telemetry",
  "record",
] as const;
export type View = (typeof raceViews)[number];
export const sections = ["history", "calendar", "telemetry", "record"] as const;
export type Section = (typeof sections)[number];
export function pathFor(id: Race, view: View) {
  return `#/f1/${archiveYear}/${id}/race/${view}`;
}
export function pageFor(year: number, section: Section = "history") {
  return `#/f1/${year}/${section}`;
}
export function calendarFor(id: Race, view?: View) {
  const watch = `${pageFor(archiveYear, "calendar")}/${id}`;
  return view ? `${watch}/${view}` : watch;
}
export type Route =
  | { kind: "unknown" }
  | {
      kind: "section";
      year: number;
      section: Section;
      selected?: Race;
      returnView?: View;
    }
  | { kind: "event"; year: number; view: View; id: Race };
export function readRoute(hash: string, search = ""): Route {
  if (!hash && !search)
    return { kind: "section", year: archiveYear, section: "history" };
  // A valid fragment is self-contained. Do not guess a season or a race from bare legacy numbers.
  for (const year of years) {
    if (!hash && search === "?season=" + year)
      return { kind: "section", year, section: "history" };
    for (const section of sections)
      if (hash === pageFor(year, section))
        return { kind: "section", year, section };
  }
  for (const id of ids) {
    if (hash === calendarFor(id))
      return {
        kind: "section",
        year: archiveYear,
        section: "calendar",
        selected: id,
      };
    for (const view of raceViews) {
      if (hash === pathFor(id, view))
        return { kind: "event", year: archiveYear, id, view };
      if (hash === calendarFor(id, view))
        return {
          kind: "section",
          year: archiveYear,
          section: "calendar",
          selected: id,
          returnView: view,
        };
    }
  }
  return { kind: "unknown" };
}
export function searchRaces(query: string) {
  const term = query
    .toLowerCase()
    .trim()
    .replace(/[-\s]+/g, " ");
  return ids.filter((id) => title(id).toLowerCase().includes(term));
}
// The source adaptation has no ingestion path. All historical market payloads are excluded.
export function coverage(id: Race) {
  if (id === "bahrain")
    return "No original forecast is available for this archive link. Earlier calendars also used this label for different venues.";
  if (id === "singapore")
    return "The saved forecast referred to a different event. A separate starting grid cannot replace it.";
  return "There is no independently verified forecast for this event in this edition.";
}
export const verifiedRecord = (year: number) =>
  summarize([], year, "race", "verified");
