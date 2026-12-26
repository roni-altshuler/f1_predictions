import {
  archiveYear,
  years,
  ids,
  title,
  searchRaces,
  raceViews,
  sections,
  readRoute,
  pathFor,
  pageFor,
  coverage,
  verifiedRecord,
  type Race,
  type View,
  type Section,
} from "./model.ts";
import { planner, mountPlanner } from "./planner.ts";
import { strategy, mountStrategy } from "./strategy.ts";
import { circuit, circuitLinks, mountCircuit } from "./circuit.ts";
import { replay, mountReplay } from "./replay.ts";

const main = document.querySelector<HTMLElement>("main")!;
const nav = document.querySelector<HTMLElement>("#primary")!;
const labels: Record<Section, string> = {
  history: "Archive",
  calendar: "Calendar",
  "demo/replay": "Replay lab",
  "demo/strategy": "Strategy lab",
  telemetry: "Telemetry",
  record: "Track record",
};
const raceLabels: Record<View, string> = {
  "pre-race": "Pre-race",
  circuit: "Circuit",
  replay: "Replay",
  strategy: "Strategy",
  telemetry: "Telemetry",
  record: "Track record",
};
let cleanup: (() => void) | undefined;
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
    `${settled} verified races. Only predictions published before the start can enter the record.`,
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
            `<a href="${pathFor(id, "pre-race")}">${title(id)}<span aria-hidden="true">›</span></a>`,
        )
        .join("")
    : "<p>No match. Try another name.</p>";
}
function home(year: number) {
  const current = year === archiveYear;
  return (
    `<section class="banner">
 <svg viewBox="0 0 500 250" class="map" aria-hidden="true" fill="none">
 <defs><pattern id="paper" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" stroke="#ffffff" opacity=".13"/></pattern>
 <path id="line" d="M-5 288L115 121 Q132 98 163 103L242 118 Q274 123 276 95Q277 69 248 59L103 13Q56 -4 75 -37 M146 292L202 207 Q216 184 243 188 L366 204 Q401 210 399 177L390 56Q389 29 419 26L539 23"/></defs>
 <rect width="500" height="250" fill="url(#paper)"/>
 <g stroke-linecap="round"><use href="#line" stroke="#9a9590" stroke-width="40"/><use href="#line" stroke="#262626" stroke-width="37"/><use href="#line" stroke="#ffffff" stroke-dasharray="6 11" stroke-width="1.5" opacity=".65"/>
 <path d="M152 280L202 207 Q216 184 243 188 L366 204 Q401 210 399 177L390 56Q389 29 419 26L530 23" stroke="#f77662" stroke-width="4"/>
 <path d="M77 174 L115 121 Q132 98 163 103L242 118 Q274 123 276 95Q277 69 248 59L103 13" stroke="#f2dec2" stroke-width="3"/></g>
 <g fill="#ff907b" stroke="#282625" stroke-width="4"><circle cx="302" cy="196" r="9"/><circle cx="390" cy="56" r="9"/><circle cx="139" cy="103" r="9"/></g>
 <g fill="#f3eae0" font-size="13" font-family="monospace"><text x="121" y="64">01</text><text x="294" y="159">02</text><text x="342" y="56">03</text></g></svg>
 <div class="intro"><span class="kicker">Formula 1 &nbsp; / &nbsp; ${year} archive</span><h1>Race centre</h1>
 <p>${current ? "Explore race pages or step through a fictional eight-lap replay." : "This season has no race data in this edition. You can still try the fictional replay."}</p>
 <div class="actions"><a class="cta" href="${pageFor(year, "demo/replay")}"><svg aria-hidden="true" width="12" height="14" viewBox="0 0 12 14"><path d="M1 1L11 7L1 13Z" fill="currentColor"/></svg>Try the replay</a><a class="secondary" href="${pageFor(year, "demo/strategy")}">Compare pit stops</a></div>
 </div></section>` +
    grid(
      `<div class="row"><h2>${year} archive</h2>${seasonPicker(year)}</div>` +
        (current
          ? `<p class="sub">Find a race by name. Official dates, results and verified forecasts are unavailable.</p>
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
  const heading = `<div class="${view === "circuit" ? "course-head" : "event-head"}"><div class="toolbar">${seasonPicker(archiveYear)}
 <label class="pick">Race page<select id="event">${ids.map((key) => `<option value="${key}" ${key === id ? "selected" : ""}>${title(key)}</option>`).join("")}</select></label>
 <div class="steps">${step(ids[i - 1], "Previous", "‹")}${step(ids[i + 1], "Next", "›")}</div></div>
 <div class="race-head"><span class="kicker">2026 archive / Race page</span><h1>${title(id)}</h1></div></div>
 <nav class="local" aria-label="Race analysis">${raceViews.map((k) => `<a href="${pathFor(id, k)}" ${view === k ? 'aria-current="page"' : ""}>${raceLabels[k]}</a>`).join("")}</nav>`;
  if (view === "circuit") return heading + circuit(archiveYear, id);
  const content: Record<Exclude<View, "circuit">, string> = {
    "pre-race": `<span class="kicker">Pre-race · Winner probabilities</span><h2>Forecast withheld</h2><p>${coverage(id)}</p>
 <details><summary>What would qualify?</summary><p>A complete field of driver probabilities must match this event and session. We require a frozen model version, reviewed data rights and independent evidence of publication before the start. A reconstruction cannot fill that gap.</p></details>`,
    replay: `<h2>Race replay unavailable</h2><p>No cleared lap history is included for ${title(id)}. The separate demo uses three fictional cars.</p>${arrow(pageFor(archiveYear, "demo/replay"), "Open fictional replay")}`,
    strategy: `<h2>Race strategy unavailable</h2><p>Measured tyre wear, stint history and pit losses are missing for ${title(id)}. Try a separate example with adjustable assumptions.</p>${arrow(pageFor(archiveYear, "demo/strategy"), "Try the strategy example")}`,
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
        arrow(pageFor(archiveYear, "calendar") + "/" + id, "Choose a date"),
        true,
      ) + arrow(pageFor(archiveYear), "All race pages"),
    )
  );
}
function telemetry() {
  return `<span class="kicker">Data coverage</span><h2>Telemetry unavailable</h2><p>No licensed, synchronized speed, gear, brake or throttle traces are included. Sector times alone cannot establish who was driving.</p><p>Driver identification is off. The demo shows fictional positions only.</p>`;
}
function sectionPage(year: number, section: Section, selected?: Race) {
  if (section === "history") return home(year);
  const demo = section.startsWith("demo/");
  const header = heading(
    demo ? "Independent demo / Fictional data" : `Formula 1 / ${year} archive`,
    labels[section],
  );
  const back = arrow(pageFor(year), `Return to ${year} archive`);
  switch (section) {
    case "calendar":
      return (
        header +
        grid(
          planner(year, selected),
          `<section class="card">${seasonPicker(year)}${back}</section>`,
        )
      );
    case "demo/replay":
      return (
        header +
        grid(
          replay(),
          panel(
            "Replay guide",
            "Follow the lead",
            "Watch how a pit stop changes the order. Scrub to a lap, adjust playback speed or pause to read the gaps.",
            arrow(pageFor(year, "demo/strategy"), "Compare pit stops"),
            true,
          ) + back,
        )
      );
    case "demo/strategy":
      return (
        header +
        grid(
          strategy(),
          panel(
            "Assumptions",
            "Equal stints",
            "Only tyre age and the time spent stopping vary in this example. It offers no race-specific advice or measured degradation.",
            arrow(pageFor(year, "demo/replay"), "Try the replay"),
            true,
          ) + back,
        )
      );
    case "telemetry":
      return (
        header +
        grid(
          telemetry(),
          panel(
            "Replay",
            "Eight fictional laps",
            "Explore gaps and pit stops without a timing feed.",
            arrow(pageFor(year, "demo/replay"), "Try the replay"),
            true,
          ) + back,
        )
      );
    case "record": {
      const { settled } = verifiedRecord(year);
      return (
        header +
        grid(
          `<span class="kicker">Pre-race winner accuracy</span><h2>Unscored</h2><p>${settled} races qualify in this edition. No hit rate, Brier score or log loss is available.</p>
    <h3>What counts as a forecast?</h3><p>A verified forecast assigns probabilities across the full field before the start. Its publication receipt, event identity and settled winner must agree. Each race counts once.</p><p>Later reconstructions, starting grids and in-race estimates stay separate. Neither demo makes a prediction.</p>`,
          `<section class="card">${seasonPicker(year)}${back}</section>`,
        )
      );
    }
  }
}
function render(focus = false) {
  cleanup?.();
  cleanup = undefined;
  const route = document.body.dataset.recovery
    ? { kind: "unknown" as const }
    : readRoute(location.hash, location.search);
  const year = route.kind === "unknown" ? archiveYear : route.year;
  const current =
    route.kind === "section"
      ? route.section
      : route.kind === "event"
        ? "history"
        : undefined;
  const base = document.body.dataset.recovery
    ? location.protocol === "file:"
      ? "./index.html"
      : "/f1_predictions/"
    : "";
  nav.innerHTML = sections
    .map(
      (s) =>
        `<a href="${base + pageFor(year, s)}" ${s === current ? 'aria-current="page"' : ""}>${labels[s]}</a>`,
    )
    .join("");
  document.querySelector<HTMLAnchorElement>(".brand")!.href =
    base + pageFor(archiveYear);
  if (route.kind === "unknown") {
    main.innerHTML = `<section class="card narrow"><h1>Choose an archive page</h1><p>This link does not identify a unique race. Round numbers changed across calendars, so no race was selected.</p>${arrow(base + pageFor(archiveYear), "Open the 2026 archive")}</section>`;
  } else if (route.kind === "event") {
    main.innerHTML = eventPage(route.id, route.view);
    if (route.view === "circuit") mountCircuit(route.year, route.id);
    const picker = document.querySelector<HTMLSelectElement>("#event")!;
    picker.onchange = () => {
      location.hash = pathFor(picker.value as Race, route.view);
    };
  } else {
    main.innerHTML = sectionPage(year, route.section, route.selected);
    if (route.section === "demo/replay") cleanup = mountReplay();
    if (route.section === "demo/strategy") mountStrategy();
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
  document.title = `${h.textContent}${route.kind === "event" ? " · " + raceLabels[route.view] : ""}${current?.startsWith("demo/") ? " · Demo" : route.kind === "unknown" ? "" : " · " + year} · RaceIQ`;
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
window.addEventListener("pagehide", () => cleanup?.());
window.addEventListener("pageshow", (e) => {
  if (e.persisted) render();
});
render();
