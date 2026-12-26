import catalog from "./circuitCache.json" with { type: "json" };
import { decode, measure, locate, type Course } from "./geometry.ts";
import { pathFor, title, type Race } from "./model.ts";

type Entry = (typeof catalog)[number];
const osm = "https://www.openstreetmap.org/copyright";
const odbl = "https://opendatacommons.org/licenses/odbl/1-0/";
const licence =
  "https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf";
const credit = "© OpenStreetMap contributors";
const km = (m: number) => (m / 1000).toFixed(3) + " km";
const metres = (dm: number) => Math.round(dm / 10) + " m";
const link = (url: string, label: string) =>
  `<a href="${url}" rel="noreferrer">${label}</a>`;

export function findCircuit(season: number, id: string, layout?: string) {
  return catalog.find(
    (c) =>
      c.season === season &&
      c.event === id &&
      (layout === undefined || layout === c.layout),
  );
}
export function circuitLinks(season: number, id?: Race) {
  return catalog
    .filter((c) => c.season === season && c.event !== id)
    .map((c) =>
      link(pathFor(c.event as Race, "circuit"), title(c.event as Race)),
    )
    .join(" · ");
}

function projection(course: Course) {
  const xs = course.points.map((p) => p.x),
    ys = course.points.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
    cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const scale = Math.min(
    322 / (Math.max(...xs) - Math.min(...xs)),
    292 / (Math.max(...ys) - Math.min(...ys)),
  );
  return ({ x, y }: { x: number; y: number }) => ({
    x: 210 + (x - cx) * scale,
    y: 181 + (y - cy) * scale,
  });
}
function routePoints(course: Course) {
  const project = projection(course);
  return course.points
    .map((p) => {
      const { x, y } = project(p);
      return x.toFixed(2) + "," + y.toFixed(2);
    })
    .join(" ");
}

export const mapCredit = () =>
  link(osm, credit) + " · " + link(odbl, "ODbL 1.0");
export function thumbnail(year: number, event: Race, layout: string) {
  const c = findCircuit(year, event, layout);
  return c
    ? `<svg aria-hidden="true" viewBox="0 0 420 360"><polyline points="${routePoints(measure(decode(c.line)))}" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="10"/></svg>`
    : "";
}

function mapDrawing(c: Entry, course: Course) {
  const project = projection(course);
  const path = routePoints(course);
  const start = project(course.points[0]);
  const pins = c.marks
    .map(({ metre }, i) => {
      const { x, y } = project(locate(course, metre / c.metres));
      const d = x < 210 ? -1 : 1;
      return `<g data-stop="${metre}" transform="translate(${x} ${y})"><path d="M0 0h${d * 32}" stroke="#ffb39f" stroke-width="2"/><circle r="4" fill="#ffb39f" stroke="#292827" stroke-width="2"/><circle cx="${d * 33}" r="14" fill="#ffcab9"/><text x="${d * 33}" y="5" text-anchor="middle" fill="#292827" font-size="15" font-weight="bold">${i + 1}</text></g>`;
    })
    .join("");
  return `<svg id="course-map" role="img" aria-label="North-up map of ${c.name}. Clockwise from the square start marker. Three numbered locations correspond to buttons beside the elevation profile." viewBox="0 0 420 360">
 <defs><pattern id="mesh" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M0 30V0H30" fill="none" stroke="#ffffff" opacity=".12" /></pattern></defs>
 <rect width="420" height="360" fill="url(#mesh)"/>
 <g transform="translate(388 38)" fill="white"><text text-anchor="middle" y="-8" font-size="14" font-weight="700">N</text><path d="M0 0L7 19 0 15 -7 19Z"/></g>
 <g fill="none" stroke-linejoin="round" stroke-linecap="round"><defs><polyline id="route-line" points="${path}"/></defs><use href="#route-line" stroke="#fffcf6" stroke-width="11"/><use href="#route-line" stroke="#53514e" stroke-width="6"/><use id="course-progress" href="#route-line" stroke="#fa826c" stroke-width="6"/></g>
 <g data-stop="0" transform="translate(${start.x} ${start.y})"><rect x="-7" y="-7" width="14" height="14" fill="white" stroke="#232220" stroke-width="2"/><path d="M-5 -5H0V0H-5ZM0 0H5V5H0Z" fill="#232220"/></g>
 ${pins}
 <g id="course-pin"><circle r="13" fill="#ed705e" stroke="#222" stroke-width="2"/><circle r="6" fill="#fff"/></g>
 </svg>`;
}

function profile(c: Entry) {
  const z = c.elevation;
  const lo = Math.min(...z),
    hi = Math.max(...z);
  const y = (h: number) => 128 - (114 * (h - lo)) / Math.max(1, hi - lo);
  const line = z
    .map(
      (h, i) => ((i * 520) / (z.length - 1)).toFixed(2) + "," + y(h).toFixed(2),
    )
    .join(" ");
  function cursor(m: number) {
    const f = (m / c.metres) * (z.length - 1),
      idx = Math.min(Math.floor(f), z.length - 2);
    const h = z[idx] + (f - idx) * (z[idx + 1] - z[idx]);
    return { x: (520 * m) / c.metres, y: y(h), h };
  }
  const graph = `<svg id="elevation" viewBox="0 0 520 140" preserveAspectRatio="none" role="img" aria-label="Smoothed elevation estimates by distance, ranging from ${metres(lo)} to ${metres(hi)}. Use the lap position slider for values.">
 <path d="M0 14H520M0 71H520M0 128H520 M130 0V140M260 0V140M390 0V140" fill="none" stroke="#dedad4" stroke-dasharray="4 4"/>
 <polygon points="0,140 ${line} 520,140" fill="#f7d8cf" opacity=".8"/>
 <polyline points="${line}" fill="none" stroke-width="3" stroke="#a2322a" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
 <line id="crosshair" y1="0" y2="140" stroke="#252423" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
 <ellipse id="elevation-pin" rx="6" ry="6" stroke="white" stroke-width="2.5" fill="#252423"/>
 </svg>`;
  return {
    lo,
    hi,
    graph,
    cursor,
    at: (h: number) => Math.round((c.metres * z.indexOf(h)) / (z.length - 1)),
  };
}

function sources(c: Entry, course: Course) {
  return `<details class="course-notes"><summary>Map sources, method and licences</summary>
 <p>${c.name} · ${c.layout}. ${link("https://www.openstreetmap.org/relation/" + c.relation, "OSM relation " + c.relation)} at ${c.asOf} 00:00 UTC. This community centreline measures about ${Math.round(course.total)} m horizontally. Distances scale to the documented lap length from the mapped start. The loop ends back at that point, which need not be the timing line. Pins mark the midpoints of mapped sections. They do not locate corner apexes.</p>
 <p>${mapCredit()} · <a id="geometry-download" download="${c.layout}.geojson">Save route geometry</a>. Keep attribution and licence when sharing. See the project’s circuit manifest for provenance and specification sources.</p>
 <p>Copernicus GLO-30 is a surface model from earlier satellite acquisitions. Trees, buildings and bridges can distort the profile. We interpolate the grid at roughly 25 m intervals, smooth around the loop with a 40 m Gaussian standard deviation, then sum positive rises. Heights use EGM2008. Testing 20, 40 and 80 m smoothing gives ${c.sensitivity[0]}–${c.sensitivity[1]} m of gain. The range describes sensitivity to smoothing. It is not a confidence interval.</p>
 <p>Terrain profile produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.</p>
 <p>The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30. No endorsement is implied. Redistribution must preserve the notices and pass on the ${link(licence, "Copernicus licence")} obligations.</p>
 </details>`;
}
export function circuit(year: number, event: Race) {
  if (year === 2026 && event === "belgium")
    return `<section class="card"><h2>Circuit temporarily unavailable</h2><p>Belgium’s layout, elevation profile and route download are temporarily unavailable pending rights clarification.</p><p>Official sector boundaries unavailable.</p><p>Available circuits · ${circuitLinks(year)}</p></section>`;
  const c = findCircuit(year, event);
  if (!c)
    return `<section class="card"><h2>Circuit unavailable</h2><p>There is no reviewed layout for ${title(event)} in ${year}. Explore a mapped course instead.</p>${circuitLinks(year)}</section>`;
  const course = measure(decode(c.line));
  const { lo, hi, at, graph } = profile(c);
  const extrema = (label: string, z: number) =>
    `<button type="button" data-metre="${at(z)}" aria-label="Go to ${label} elevation, ${metres(z)}"><span>${label} ›</span>${metres(z)}</button>`;
  return `<section class="atlas" aria-labelledby="track-name">
 <div class="map-block">
 <div class="map-name"><span class="kicker">${c.season} · Grand Prix circuit</span><h2 id="track-name">${c.name}</h2>
 <div class="map-spec">${km(c.metres)} <span>${c.turns} turns</span> Clockwise ↻</div></div>
 ${mapDrawing(c, course)}
 <div class="map-reading" aria-hidden="true"></div>
 <div class="map-credit">${mapCredit()}</div>
 </div>
 <div class="profile-block">
 <span class="kicker">Terrain estimate · Copernicus GLO-30</span>
 <div class="profile-title"><h2>Elevation</h2><output for="lap-distance" id="track-value" aria-live="off"></output></div>
 <div class="terrain-stats">${extrema("Lowest", lo)}${extrema("Highest", hi)}<div><span>Surface gain</span>≈ ${c.gain} m</div></div>
 <p class="sensitivity">Estimated gain varies from <b>${c.sensitivity[0]} to ${c.sensitivity[1]} m</b> with smoothing.</p>
 <div class="trace">${graph}</div>
 <label class="scrub" for="lap-distance"><span>0 km</span><strong>Lap position</strong><span>${km(c.metres)}</span></label>
 <input id="lap-distance" type="range" min="0" max="${c.metres}" step="1" value="${c.marks[0].metre}" aria-label="Lap position in metres" aria-describedby="data-quality">
 <div class="locations">${c.marks.map((p, i) => `<button type="button" data-metre="${p.metre}"><b>${i + 1}</b>${p.name}</button>`).join("")}</div>
 <p id="data-quality">Select the map, chart or slider to explore. The 30 m grid includes trees and buildings. Road height may differ.</p>
 <p class="sector-note">Official sector boundaries unavailable.</p>
 </div>
 </section>
 ${sources(c, course)}
 <p class="other-tracks">Other circuits &nbsp; ${circuitLinks(year, event)}</p>`;
}
function nearest(course: Course, x: number, y: number) {
  const project = projection(course);
  let best = Infinity,
    result = 0;
  course.points.slice(1).forEach((p, i) => {
    const a = project(course.points[i]),
      b = project(p);
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const t = Math.min(
      1,
      Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)),
    );
    const d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t);
    if (d < best) {
      best = d;
      result = (course.points[i].d * (1 - t) + p.d * t) / course.total;
    }
  });
  return result;
}
export function mountCircuit(year: number, id: Race) {
  const c = findCircuit(year, id);
  if (!c) return;
  const coordinates = decode(c.line),
    course = measure(coordinates);
  const { cursor } = profile(c),
    project = projection(course);
  const el = (selector: string) => document.querySelector(selector)!;
  const slider = el("#lap-distance") as HTMLInputElement;
  const route = el("#route-line") as SVGPolylineElement;
  const distance = route.getTotalLength();
  const controls = document.querySelectorAll<HTMLButtonElement>("[data-metre]");
  const map = el("#course-map") as SVGSVGElement;
  const graph = el("#elevation") as SVGSVGElement;
  const update = (m: number) => {
    slider.value = String(m);
    const { x, y, h } = cursor(m),
      ratio = m / c.metres;
    const pin = project(locate(course, ratio));
    el("#course-pin").setAttribute("transform", `translate(${pin.x} ${pin.y})`);
    el("#course-progress").setAttribute(
      "stroke-dasharray",
      `${ratio * distance} ${distance}`,
    );
    el("#elevation-pin").setAttribute("cx", String(x));
    el("#elevation-pin").setAttribute("cy", String(y));
    for (const k of ["x1", "x2"]) el("#crosshair").setAttribute(k, String(x));
    const value = km(m) + " · ≈ " + metres(h);
    el("#track-value").textContent = value;
    el(".map-reading").textContent =
      (c.marks.find((mark) => mark.metre === m)?.name ?? "Lap position") +
      " · " +
      value;
    slider.setAttribute(
      "aria-valuetext",
      m + " metres along the lap, estimated elevation " + metres(h),
    );
    controls.forEach((b) =>
      b.setAttribute("aria-pressed", String(m === Number(b.dataset.metre))),
    );
  };
  controls.forEach((b) => (b.onclick = () => update(Number(b.dataset.metre))));
  slider.oninput = () => update(slider.valueAsNumber);
  for (const svg of [map, graph])
    svg.onclick = (event) => {
      const stop = (event.target as Element).closest<SVGGElement>(
        "[data-stop]",
      );
      if (stop) return update(Number(stop.dataset.stop));
      const matrix = svg.getScreenCTM();
      if (!matrix) return;
      const { x, y } = new DOMPoint(
        event.clientX,
        event.clientY,
      ).matrixTransform(matrix.inverse());
      const ratio = svg === map ? nearest(course, x, y) : x / 520;
      update(Math.round(c.metres * Math.min(1, Math.max(0, ratio))));
    };
  const file = {
    type: "Feature",
    properties: {
      attribution: credit,
      licence: odbl,
      relation: c.relation,
      asOf: c.asOf,
      layout: c.layout,
      landmarks: c.marks,
    },
    geometry: { type: "LineString", coordinates },
  };
  el("#geometry-download").setAttribute(
    "href",
    "data:application/geo+json," + encodeURIComponent(JSON.stringify(file)),
  );
  update(slider.valueAsNumber);
}
