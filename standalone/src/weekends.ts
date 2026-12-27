import snapshot from "./weekends.json" with { type: "json" };
import { pageFor, pathFor, title, type Race } from "./model.ts";
import { thumbnail, mapCredit } from "./circuit.ts";

type Meeting = (typeof snapshot.meetings)[number];
const drivers: Record<string, string> = snapshot.drivers,
  teams: Record<string, string> = snapshot.constructors;
const team = (m: Meeting, driver: string) =>
  teams[(m.entries as Record<string, string>)[driver]];
const date = (value: string, zone: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: zone,
  }).format(new Date(value));
export const weekend = (season: number, event: string) =>
  snapshot.meetings.find((m) => m.season === season && m.event === event);
export function lapTime(ms: number) {
  return (
    Math.floor(ms / 60000) +
    ":" +
    String(Math.floor(ms / 1000) % 60).padStart(2, "0") +
    "." +
    String(ms % 1000).padStart(3, "0")
  );
}
export function highlights(year: number) {
  const meetings = snapshot.meetings.filter((m) => m.season === year);
  if (!meetings.length) return "";
  return `<div class="featured">${meetings
    .map((m) => {
      const id = m.event as Race;
      return `<article class="race-tile">
 <div><span class="kicker">Round ${m.round} · ${date(m.starts.race, m.zone)}</span>
 <h2>${title(id)} <small>${m.venue}</small></h2>
 <p>Winner <b>${drivers[m.podium[0]]}</b></p>
 <a class="cta" href="${pathFor(id, "results")}" aria-label="View results for ${title(id)}">View results <span aria-hidden="true">→</span></a></div>
 <a class="outline" href="${pathFor(id, "circuit")}" aria-label="Circuit · ${m.venue}">${thumbnail(year, id, m.layout)}<span>Circuit →</span></a></article>`;
    })
    .join("")}</div><div class="credits">${mapCredit()}</div>`;
}
const sessions = {
  fp1: "Practice 1",
  fp2: "Practice 2",
  fp3: "Practice 3",
  qualifying: "Qualifying",
  race: "Race",
};
export function timetable(m: Meeting, zone: string, scoped = false) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: zone,
  });
  return Object.entries(sessions)
    .map(([key, label]) => {
      const t = m.starts[key as keyof typeof sessions];
      const time = `<time datetime="${t}">${date(t, zone)} · ${fmt.format(new Date(t))}</time>`;
      if (!scoped) return `<li><b>${label}</b>${time}</li>`;
      const fact =
        key === "race"
          ? `Winner · ${drivers[m.podium[0]]}`
          : key === "qualifying"
            ? `Pole · ${drivers[m.pole.driver]} · ${lapTime(m.pole.ms)}`
            : "Schedule only. Practice results unavailable.";
      return `<details name="session"><summary>${label} ${time}</summary><p>${fact}</p></details>`;
    })
    .join("");
}
const labels = {
  schedule: "Venue programme",
  qualifying: "Qualifying report",
  race: "Race report",
  team: "Team lap times",
  revision: "Wikipedia contributors · fastest lap, lap number and round",
};
export function programme(year: number, selected?: Race) {
  if (selected) {
    const m = weekend(year, selected);
    if (!m)
      return '<p class="notice">Session times unavailable for this weekend. Personal dates are reminders only.</p>';
    return `<section class="card season-dates"><span class="kicker">${m.venue}</span><h2>Scheduled sessions</h2><p class="sub">Local circuit times (CEST). Actual starts may differ.</p>${timetable(m, m.zone, true)}<a class="arrow" href="${pathFor(selected, "results")}">Results, UTC times and sources →</a></section>`;
  }
  const meetings = snapshot.meetings.filter((m) => m.season === year);
  if (!meetings.length) return "";
  return `<section class="card season-dates"><h2>Scheduled sessions</h2><p class="sub">Two race weekends · local circuit times (CEST). Actual starts may differ.</p>${meetings.map((m) => `<details><summary>${title(m.event as Race)} · ${date(m.starts.race, m.zone)}</summary><ul class="times">${timetable(m, m.zone)}</ul><a href="${pathFor(m.event as Race, "results")}">Results and UTC times →</a></details>`).join("")}</section>`;
}
// Compare shared podium places only. Missing finishers have no inferred rank.
export function comparePodiums(m: Meeting) {
  const earlier = snapshot.meetings
    .filter((x) => x.season === m.season && x.starts.race < m.starts.race)
    .sort((a, b) => b.starts.race.localeCompare(a.starts.race))[0];
  if (!earlier) return "";
  const shared = m.podium.filter((d) => earlier.podium.includes(d));
  if (!shared.length) return "";
  return `<div class="comparison"><h3>Compared with ${earlier.venue}</h3>
 <p class="sub">Shared podium finishers in rounds ${earlier.round} and ${m.round}. Two races cannot establish a trend.</p>
 <ul class="times">${shared.map((d) => `<li><span>${drivers[d]}</span><b>P${earlier.podium.indexOf(d) + 1} → P${m.podium.indexOf(d) + 1}</b></li>`).join("")}</ul>
 <a href="${pathFor(earlier.event as Race, "results")}">View ${title(earlier.event as Race)} results and sources</a></div>`;
}
export function results(year: number, event: Race) {
  const m = weekend(year, event);
  if (!m)
    return `<section class="card"><h2>Results unavailable</h2><p>No reviewed result for ${title(event)} in ${year}.</p><a href="${pageFor(year)}">Browse reviewed weekends →</a></section>`;
  const timing = (what: string, d: { driver: string; ms: number }) =>
    `<li><div><span class="kicker">${what}</span><strong>${drivers[d.driver]}</strong><small>${team(m, d.driver)}</small></div><b>${lapTime(d.ms)}</b></li>`;
  return `<div class="grid recap">
 <section class="card">
 <span class="kicker">Round ${m.round} · ${m.venue} · ${date(m.starts.race, m.zone)} ${m.season} · ${m.laps} laps</span>
 <h2>Race podium</h2>
 <ol class="podium">${m.podium.map((d, i) => `<li><b aria-hidden="true">0${i + 1}</b><strong>${drivers[d]}</strong><small>${team(m, d)}</small></li>`).join("")}</ol>
 <h3>Lap highlights</h3>
 <ul class="times">${timing("Qualifying pole", m.pole)}${timing("Fastest race lap · Lap " + m.fastest.lap, m.fastest)}</ul>
 <p class="sub">Coverage includes the podium and selected lap times. Sector splits, complete lap histories and telemetry are unavailable.</p>
 ${comparePodiums(m)}
 <details class="evidence"><summary>Sources and coverage</summary>
 <p>Reviewed 26 December 2026. The programme lists scheduled starts. Post-race reports supply historical facts only. No winner forecast was scored.</p>
 <ul>${Object.entries(m.sources)
   .map(
     ([k, s]) =>
       `<li><a rel="noreferrer" href="${s.url.replaceAll("&", "&amp;")}">${labels[k as keyof typeof labels]}</a></li>`,
   )
   .join("")}</ul></details></section>
 <aside><section class="card"><h2>Weekend schedule</h2>
 <label class="clock">Time zone<select id="clock"><option value="${m.zone}">${m.venue} · CEST</option><option value="UTC">UTC</option></select></label>
 <ul class="times" id="schedule" aria-live="polite">${timetable(m, m.zone)}</ul>
 <p class="sub">Scheduled starts. Actual start times may differ.</p>
 <a href="${pathFor(event, "circuit")}">Explore ${m.venue} circuit →</a></section>
 <section class="card dark"><span class="kicker">Tyre strategy</span><h2>${drivers[m.podium[0]]}</h2><p>${m.strategy}</p></section></aside></div>`;
}
export function mountResults(year: number, event: Race) {
  const picker = document.querySelector<HTMLSelectElement>("#clock"),
    m = weekend(year, event);
  if (picker && m)
    picker.onchange = () => {
      document.querySelector("#schedule")!.innerHTML = timetable(
        m,
        picker.value,
      );
    };
}
