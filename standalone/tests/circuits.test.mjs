import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  manifest,
  cache,
  generate,
  compile,
  route,
  climb,
  interpolate,
  smooth,
} from "../circuits/import.mjs";
import { findCircuit, circuit } from "../src/circuit.ts";
import { measure, decode, locate } from "../src/geometry.ts";

// Independently walked checksums, WGS84 distances and native DSM profiles.
const expected = {
  italy: [
    5793,
    11,
    294,
    5797.92,
    1795,
    2016,
    49,
    32,
    72,
    "48f5d08b4bf883a83aea78d4b92c9675ca80492fb726729c6f3eb2d90949405c",
  ],
  austria: [
    4326,
    10,
    248,
    4308.59,
    6789,
    7397,
    79,
    74,
    83,
    "e4f29c2c9d74cf651b0ee01d285969e8e118990f08c38b8a4e9b1fba98eaa8f9",
  ],
};
const read = (folder, e) =>
  JSON.parse(readFileSync("circuits/" + folder + "/" + e.layout + ".json"));
const [monza, spielberg] = manifest.layouts;
for (const [
  id,
  [length, turns, count, distance, low, high, gain, min, max, hash],
] of Object.entries(expected)) {
  test(id + " matches independent geometry and surface checks", () => {
    const c = findCircuit(2026, id, manifest.routes["2026/" + id]);
    assert.deepEqual(
      [c.metres, c.turns, c.direction],
      [length, turns, "clockwise"],
    );
    const line = decode(c.line);
    assert.equal(line.length, count);
    assert.deepEqual(line[0], line.at(-1));
    assert.equal(
      createHash("sha256")
        .update(JSON.stringify(line) + "\n")
        .digest("hex"),
      hash,
    );
    const course = measure(line);
    assert(Math.abs(course.total - distance) < 1);
    assert.deepEqual(locate(course, 0), locate(course, 1));
    assert.deepEqual(
      [
        Math.min(...c.elevation),
        Math.max(...c.elevation),
        c.gain,
        ...c.sensitivity,
      ],
      [low, high, gain, min, max],
    );
    assert.equal(c.elevation[0], c.elevation.at(-1));
    assert.equal(c.elevation.length, Math.round(course.total / 25) + 1);
    assert(
      c.marks.every(
        (m, i) => m.metre > (c.marks[i - 1]?.metre ?? 0) && m.metre < c.metres,
      ),
    );
    assert.equal(c.marks.length, 3);
  });
}
test("Belgium retains its route without a map, profile or downloadable data during the rights review", () => {
  assert.deepEqual(Object.keys(manifest.routes).sort(), [
    "2026/austria",
    "2026/italy",
  ]);
  assert.deepEqual(
    generate()
      .map((c) => c.event)
      .sort(),
    ["austria", "italy"],
  );
  for (const folder of ["osm", "dem"]) {
    assert.deepEqual(
      readdirSync("circuits/" + folder)
        .filter((f) => f.endsWith(".json"))
        .sort(),
      manifest.layouts.map((c) => c.layout + ".json").sort(),
    );
  }
  assert.equal(findCircuit(2026, "belgium"), undefined);
  const html = circuit(2026, "belgium");
  assert.match(html, /temporarily unavailable pending rights clarification/);
  assert.doesNotMatch(
    html,
    /course-map|geometry-download|lap-distance|<svg|<button/,
  );
  for (const file of ["dist/index.html", "dist/404.html"]) {
    const page = readFileSync(file, "utf8");
    assert.match(page, /noindex,nofollow/);
    assert.match(page, /Live timing off/);
    assert.doesNotMatch(page, /spa-gp-|francorchamps/i);
  }
});
test("offline inputs reproduce the reviewed cache and preserve licensing", () => {
  cache();
  assert.deepEqual(generate(), generate());
  const data = circuit(2026, "italy");
  assert.match(data, /Official sector boundaries unavailable/);
  for (const text of [
    "© OpenStreetMap contributors",
    "https://opendatacommons.org/licenses/odbl/1-0/",
    "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.",
    "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30",
  ])
    assert(data.includes(text));
});
test("seasons, event and layout identifiers fail closed", () => {
  for (const args of [
    [2025, "italy"],
    [2026, "france"],
    [2026, "italy", spielberg.layout],
    [2026, "italy", ""],
  ])
    assert.equal(findCircuit(...args), undefined);
  assert.doesNotMatch(circuit(2026, "canada"), /id="course-map"/);
  for (const corrupt of [
    (x) => (x.routes["2026/italy"] = spielberg.layout),
    (x) => (x.layouts[0].gpDate = "2026-09-07"),
    (x) => (x.layouts[0].osm.sha256 = "missing"),
    (x) => (x.layouts[0].dem.sha256 = spielberg.dem.sha256),
    (x) => (x.layouts[0].osm.licence = "unknown"),
    (x) => (x.layouts[0].dem.datum = "unknown"),
    (x) => (x.layouts[0].sectors = [1, 2]),
    (x) => (x.layouts[0].osm.query = spielberg.osm.query),
    (x) => (x.layouts[0].metres = 4326),
    (x) => (x.layouts[0].osm.landmarks = [1, 2, 3]),
    (x) => (x.layouts[0].direction = "counterclockwise"),
    (x) => x.layouts.push(x.layouts[0]),
  ]) {
    const changed = structuredClone(manifest);
    corrupt(changed);
    assert.throws(() => generate(changed));
  }
});
test("unrelated tiles, future nodes, branches and missing OSM ways are rejected", () => {
  const osm = read("osm", monza);
  assert.throws(() => compile(monza, osm, read("dem", spielberg)));
  assert.throws(() => route(monza, read("osm", spielberg)));
  const way = osm.find((e) => e.type === "way");
  assert.throws(() =>
    route(
      monza,
      osm.filter((e) => e !== way),
    ),
  );
  const previous = way.nodes[1];
  way.nodes[1] = way.nodes[0];
  assert.throws(() => route(monza, osm), /Fork/);
  way.nodes[1] = previous;
  osm.find((e) => e.type === "node").timestamp = "2026-09-07T00:00:00Z";
  assert.throws(() => route(monza, osm), /Post-snapshot/);
});
test("bilinear interpolation uses pixel centres and rejects holes", () => {
  const grid = {
    west: 4,
    north: 40,
    dx: 2,
    dy: 1,
    rows: [
      [2, 6],
      [8, 12],
    ],
  };
  assert.equal(interpolate(grid, 5, 39.5), 7);
  assert.equal(interpolate(grid, 4, 40), 2);
  assert.throws(() => interpolate(grid, 3, 40));
  grid.rows[1][1] = null;
  assert.throws(() => interpolate(grid, 5, 39.5));
});
test("gain includes the closing rise and smoothing wraps a lap", () => {
  assert.equal(climb([2, 1, 4, 1]), 4);
  const pulse = Array(40).fill(0);
  pulse[0] = 100;
  const filtered = smooth(pulse, 25, 40);
  assert.equal(filtered[1], filtered.at(-1));
  assert(filtered[1] > 0);
  assert(Math.abs(filtered.reduce((a, b) => a + b) - 100) < 1e-8);
  assert.equal(climb(smooth(Array(40).fill(600), 25, 40)), 0);
});
