import {
  archiveYear,
  years,
  ids,
  title,
  searchRaces,
  raceViews,
  sections,
  readRoute,
  calendarFor,
  pathFor,
  pageFor,
  coverage,
  verifiedRecord,
  type Race,
  type View,
  type Section,
} from "./model.ts";
import { planner, mountPlanner } from "./planner.ts";
import {
  highlights,
  weekend,
  results,
  mountResults,
  programme,
} from "./weekends.ts";
import { circuit, circuitLinks, mountCircuit } from "./circuit.ts";

const main = document.querySelector<HTMLElement>("main")!;
const nav = document.querySelector<HTMLElement>("#primary")!;
const labels: Record<Section, string> = {
  history: "Archive",
  calendar: "Calendar",
  telemetry: "Telemetry",
  record: "Track record",
};
const raceLabels: Record<View, string> = {
  results: "Results",
  "pre-race": "Pre-race",
  circuit: "Circuit",
  replay: "Replay",
  strategy: "Strategy",
  telemetry: "Telemetry",
  record: "Track record",
};

const arrow = (url: string, label: string) =>
  `<a class="arrow" href="${url}">${label} <span aria-hidden="true">→</span></a>`;
const seasonPicker = (year: number) =>
  `<label>Season<select id="season">${years.map((n) => `<option ${n === year ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
const heading = (kicker: string, name: string) =>
  `<div class="heading"><span class="kicker">${kicker}</span><h1>${name}</h1></div>`;
const grid = (body: string, aside: string) =>
  `<div class="grid"><section class="card">${body}</section><aside>${aside}</aside></div>`;
const panel = (
  kicker: string,
  head: string,
  description: string,
  link = "",
  dark = false,
) =>
  `<section class="card${dark ? " dark" : ""}"><span class="kicker">${kicker}</span><h2>${head}</h2><p>${description}</p>${link}</section>`;
function archiveSummary(year: number) {
  const { settled } = verifiedRecord(year);
  return panel(
    String(year) + " · Forecast record",
    "Unscored",
    `${settled} verified forecasts. Only predictions published before the start can enter the record.`,
    arrow(pageFor(year, "record"), "How scoring works"),
    true,
  );
}
function raceLinks(term = "") {
  const matches = searchRaces(term);
  return matches.length
    ? matches
        .map(
          (id) =>
            `<a href="${pathFor(id, weekend(archiveYear, id) ? "results" : "pre-race")}">${title(id)}<span aria-hidden="true">›</span></a>`,
        )
        .join("")
    : "<p>No match. Try another name.</p>";
}
function home(year: number) {
  const current = year === archiveYear;
  return (
    heading("Formula 1 · " + year + " archive", "Race centre") +
    highlights(year) +
    grid(
      `<div class="row"><h2>${year} archive</h2>${seasonPicker(year)}</div>` +
        (current
          ? `<p class="sub">Search the directory by country or race name. Austria and Italy have results. Other pages show gaps.</p>
 <label class="search"><span class="sr">Search race pages</span><input id="search" type="search" placeholder="Search race pages" autocomplete="off"></label>
 <div id="count" role="status">${ids.length} race pages · A–Z</div>
 <div class="directory" id="results">${raceLinks()}</div>`
          : `<p>Race pages, results and winner estimates for this season are unavailable. No other season’s data is shown.</p>${arrow(pageFor(archiveYear), "Browse the 2026 race pages")}`),
      (current
        ? panel(
            "Circuit explorer",
            "Follow the elevation",
            "Explore the two available layouts and estimated surface profiles for Monza and Spielberg.",
            circuitLinks(year),
          )
        : "") +
        panel(
          "Calendar",
          "Plan a watch day",
          "Pick a personal date and download a calendar reminder.",
          arrow(pageFor(year, "calendar"), "Open calendar"),
        ) +
        archiveSummary(year),
    )
  );
}
function eventPage(id: Race, view: View) {
  const i = ids.indexOf(id);
  const step = (key: Race | undefined, name: string, icon: string) =>
    key
      ? `<a href="${pathFor(key, view)}" aria-label="${name} race in alphabetical order">${icon}</a>`
      : `<span aria-hidden="true">${icon}</span>`;
  const heading = `<div class="course-head"><div class="toolbar">${seasonPicker(archiveYear)}
 <label class="pick">Race page · A–Z<select id="event">${ids.map((key) => `<option value="${key}" ${key === id ? "selected" : ""}>${title(key)}</option>`).join("")}</select></label>
 <div class="steps">${step(ids[i - 1], "Previous", "‹")}${step(ids[i + 1], "Next", "›")}</div></div>
 <div class="race-head"><span class="kicker">2026 archive / Race page</span><h1>${title(id)}</h1></div></div>
 <nav class="local" aria-label="Race analysis">${raceViews.map((k) => `<a href="${pathFor(id, k)}" ${view === k ? 'aria-current="page"' : ""}>${raceLabels[k]}</a>`).join("")}</nav>`;
  if (view === "results") return heading + results(archiveYear, id);
  if (view === "circuit") return heading + circuit(archiveYear, id);
  const meeting = weekend(archiveYear, id);
  const content: Record<Exclude<View, "circuit" | "results">, string> = {
    "pre-race": `<span class="kicker">Pre-race · Winner probabilities</span><h2>Forecast withheld</h2><p>${coverage(id)}</p>
 <details><summary>What would qualify?</summary><p>A complete field of driver probabilities must match this event and session. We require a frozen model version, reviewed data rights and independent evidence of publication before the start. A reconstruction cannot fill that gap.</p></details>`,
    replay: `<h2>Race replay unavailable</h2><p>No cleared lap history is included for ${title(id)}.</p>${weekend(archiveYear, id) ? arrow(pathFor(id, "results"), "See lap highlights") : ""}`,
    strategy: `${meeting ? `<h2>Tyre strategy</h2><p>${meeting.strategy}</p><a href="${meeting.sources.race.url}" rel="noreferrer">Pirelli race report</a>` : "<h2>Race strategy unavailable</h2>"}<p>Measured degradation and pit losses are unavailable for ${title(id)}.</p>`,
    telemetry: telemetry(),
    record: `<h2>No verified score</h2><p>${coverage(id)} This event contributes no score to the season record.</p>${arrow(pageFor(archiveYear, "record"), "See the season record")}`,
  };
  return (
    heading +
    grid(
      content[view],
      panel(
        "Personal calendar",
        "Revisit " + title(id),
        "Choose a personal date to watch this race.",
        arrow(calendarFor(id, view), "Choose a date"),
        true,
      ) + arrow(pageFor(archiveYear), "All race pages"),
    )
  );
}
function telemetry() {
  return `<span class="kicker">Data coverage</span><h2>Telemetry unavailable</h2><p>No licensed, synchronized speed, gear, brake or throttle traces are included. Sector times alone cannot establish who was driving.</p><p>Driver identification is off.</p>`;
}
function sectionPage(
  year: number,
  section: Section,
  selected?: Race,
  returnView?: View,
) {
  if (section === "history") return home(year);
  const header = heading(`Formula 1 / ${year} archive`, labels[section]);
  const back = arrow(pageFor(year), `Return to ${year} archive`);
  switch (section) {
    case "calendar": {
      const season = `<section class="card">${seasonPicker(year)}${back}</section>`;
      if (selected) {
        const view =
          returnView ?? (weekend(year, selected) ? "results" : "pre-race");
        return (
          heading(`${year} archive`, title(selected) + " calendar") +
          `<div class="weekend-links">
            <a class="arrow" href="${pathFor(selected, view)}"><span aria-hidden="true">←</span>Back to ${title(selected)} · ${raceLabels[view]}</a>
            ${arrow(pageFor(year, "calendar"), "Full calendar")}
          </div>
          <div class="grid"><div>${programme(year, selected)}${season}</div>
          <aside class="card watch-panel">${planner(year, selected)}</aside></div>`
        );
      }
      return header + programme(year) + grid(planner(year), season);
    }
    case "telemetry":
      return (
        header +
        grid(
          telemetry(),
          `<section class="card">${seasonPicker(year)}${back}</section>`,
        )
      );
    case "record": {
      const { settled } = verifiedRecord(year);
      return (
        header +
        grid(
          `<span class="kicker">Pre-race winner accuracy</span><h2>Unscored</h2><p>${settled} races qualify in this edition. No hit rate, Brier score or log loss is available.</p>
    <h3>What counts as a forecast?</h3><p>A verified forecast assigns probabilities across the full field before the start. Its publication receipt, event identity and settled winner must agree. Each race counts once.</p><p>Later reconstructions, starting grids and in-race estimates stay separate. Historical results are never predictions.</p>`,
          `<section class="card">${seasonPicker(year)}${back}</section>`,
        )
      );
    }
  }
}
function render(focus = false) {
  const route = document.body.dataset.recovery
    ? { kind: "unknown" as const }
    : readRoute(location.hash, location.search);
  const year = route.kind === "unknown" ? archiveYear : route.year;
  const current = route.kind === "section" ? route.section : undefined;
  const calendar =
    route.kind === "event"
      ? calendarFor(route.id, route.view)
      : route.kind === "section" && route.selected
        ? calendarFor(route.selected, route.returnView)
        : undefined;
  const base = document.body.dataset.recovery
    ? location.protocol === "file:"
      ? "./index.html"
      : "/f1_predictions/"
    : "";
  nav.innerHTML = sections
    .filter((s) => !calendar || s === "history" || s === "calendar")
    .map(
      (s) =>
        `<a href="${calendar && s === "calendar" ? calendar : base + pageFor(year, s)}" ${s === current ? 'aria-current="page"' : ""}>${labels[s]}</a>`,
    )
    .join("");
  document.querySelector<HTMLAnchorElement>(".brand")!.href =
    base + pageFor(archiveYear);
  if (route.kind === "unknown") {
    main.innerHTML = `<section class="card narrow"><h1>Choose an archive page</h1><p>This link does not identify a unique race. Round numbers changed across calendars, so no race was selected.</p>${arrow(base + pageFor(archiveYear), "Open the 2026 archive")}</section>`;
  } else if (route.kind === "event") {
    main.innerHTML = eventPage(route.id, route.view);
    if (route.view === "results") mountResults(route.year, route.id);
    if (route.view === "circuit") mountCircuit(route.year, route.id);
    const picker = document.querySelector<HTMLSelectElement>("#event")!;
    picker.onchange = () => {
      location.hash = pathFor(picker.value as Race, route.view);
    };
  } else {
    main.innerHTML = sectionPage(
      year,
      route.section,
      route.selected,
      route.returnView,
    );
    if (route.section === "calendar") mountPlanner(year);
    const query = document.querySelector<HTMLInputElement>("#search");
    if (query)
      query.oninput = () => {
        document.querySelector("#results")!.innerHTML = raceLinks(query.value);
        const n = searchRaces(query.value).length;
        document.querySelector("#count")!.textContent =
          `${n} race page${n === 1 ? "" : "s"} · A–Z`;
      };
  }
  const select = document.querySelector<HTMLSelectElement>("#season");
  if (select)
    select.onchange = () => {
      location.hash = pageFor(Number(select.value), current);
    };
  const h = main.querySelector("h1")!;
  document.title = `${h.textContent}${route.kind === "event" ? " · " + raceLabels[route.view] : ""}${route.kind === "unknown" ? "" : " · " + year} · RaceIQ`;
  if (focus) {
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}
document.querySelector<HTMLAnchorElement>(".skip")!.onclick = (e) => {
  e.preventDefault();
  main.focus();
};
window.addEventListener("hashchange", () => render(true));
window.addEventListener("pageshow", (e) => {
  if (e.persisted) render();
});
render();
