// This importer reads only checked-in, separately licensed files. No provider access.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { strict as assert } from "node:assert";
import { decode, measure, locate } from "../src/geometry.ts";

const local = (path) => new URL(path, import.meta.url);
export const manifest = JSON.parse(readFileSync(local("manifest.json")));
const sha = (buf) => createHash("sha256").update(buf).digest("hex");
function read(folder, entry) {
  const raw = readFileSync(local(folder + "/" + entry.layout + ".json"));
  assert(
    raw.length < 100000 && sha(raw) === entry[folder].sha256,
    "Unreviewed " + folder + " input",
  );
  return JSON.parse(raw);
}

function encode(line) {
  const bytes = [],
    previous = [0, 0];
  for (const vertex of line)
    vertex.forEach((coordinate, axis) => {
      const exact = Math.round(coordinate * 1e7);
      const d = exact - previous[axis];
      previous[axis] = exact;
      let n = d < 0 ? -2 * d - 1 : d * 2;
      while (n >= 128) {
        bytes.push(128 + (n % 128));
        n = Math.floor(n / 128);
      }
      bytes.push(n);
    });
  const result = Buffer.from(bytes).toString("base64");
  assert.deepEqual(decode(result), line);
  return result;
}

function simpleRing(points) {
  // These layouts have no grade-separated crossings.
  const sign = (a, b, c) =>
    Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    for (let j = i + 2; j < points.length; j++) {
      if (i === 1 && j === points.length - 1) continue;
      const c = points[j - 1],
        d = points[j];
      if (
        ["x", "y"].some(
          (k) =>
            Math.max(a[k], b[k]) < Math.min(c[k], d[k]) ||
            Math.min(a[k], b[k]) > Math.max(c[k], d[k]),
        )
      )
        continue;
      assert(
        sign(a, b, c) * sign(a, b, d) > 0 || sign(c, d, a) * sign(c, d, b) > 0,
        "Self-intersection",
      );
    }
  }
}

export function route(entry, elements) {
  const { osm } = entry;
  const byType = (type) => elements.filter((e) => e.type === type);
  const nodes = new Map(byType("node").map((n) => [n.id, n]));
  const ways = byType("way"),
    [relation] = byType("relation");
  assert(
    byType("relation").length === 1 &&
      relation.id === osm.relation &&
      relation.version === osm.version &&
      relation.tags.type === "circuit",
    "Wrong OSM relation",
  );
  assert(
    elements.every(
      (e) => e.version >= 1 && Date.parse(e.timestamp) <= Date.parse(osm.asOf),
    ),
    "Post-snapshot element",
  );
  const members = relation.members.filter((m) => m.type === "way");
  const excluded = Object.keys(osm.exclude).map(Number);
  assert.deepEqual(
    [...ways.map((w) => w.id), ...excluded].sort(),
    members.map((m) => m.ref).sort(),
    "Wrong branch exclusions",
  );
  const starts = relation.members.filter(
    (m) => m.type === "node" && m.role === "start",
  );
  assert(starts.length === 1 && starts[0].ref === osm.start, "Wrong start");
  const next = new Map();
  for (const { id, tags, nodes: ids } of ways) {
    assert(
      tags.highway === "raceway" &&
        tags.oneway === "yes" &&
        members.some((m) => m.ref === id && m.role === ""),
      "Unexpected way",
    );
    for (let i = 1; i < ids.length; i++) {
      assert(!next.has(ids[i - 1]), "Fork in course");
      next.set(ids[i - 1], { id: ids[i], way: id });
    }
  }
  const line = [],
    edges = [];
  let current = osm.start;
  do {
    const node = nodes.get(current),
      edge = next.get(current);
    assert(
      node && edge && Math.abs(node.lon) < 180 && Math.abs(node.lat) < 90,
      "Broken course",
    );
    line.push([node.lon, node.lat]);
    edges.push(edge.way);
    next.delete(current);
    current = edge.id;
  } while (current !== osm.start);
  assert(!next.size && line.length === nodes.size, "Disconnected course");
  line.push(line[0]);
  const course = measure(line),
    { points, total } = course;
  assert(
    Math.abs(total - entry.metres) / entry.metres < 0.012,
    "Unexpected GP length",
  );
  assert(
    points.slice(1).every((p, i) => p.d > points[i].d),
    "Duplicate point",
  );
  const area = points
    .slice(1)
    .reduce((s, p, i) => s + points[i].x * p.y - p.x * points[i].y, 0);
  assert(area > 0 && entry.direction === "clockwise", "Direction mismatch");
  simpleRing(points);
  assert(
    osm.landmarks.length === 3 && new Set(osm.landmarks).size === 3,
    "Missing landmark",
  );
  const marks = osm.landmarks.map((id) => {
    const name = ways.find((w) => w.id === id)?.tags.name;
    assert(
      /^[\p{L}0-9 '.-]{1,32}$/u.test(name ?? "") && edges.includes(id),
      "Invalid landmark",
    );
    const a = edges.indexOf(id),
      b = edges.lastIndexOf(id) + 1;
    assert(
      edges.slice(a, b).every((x) => x === id),
      "Discontinuous landmark",
    );
    return {
      name,
      metre: Math.round(
        ((points[a].d + points[b].d) / 2 / total) * entry.metres,
      ),
    };
  });
  return { line, course, marks };
}

export function interpolate(grid, lon, lat) {
  const x = (lon - grid.west) / grid.dx,
    y = (grid.north - lat) / grid.dy;
  const col = Math.floor(x),
    row = Math.floor(y);
  const mix = (a, b, f) => a * (1 - f) + b * f;
  function sample(i, j) {
    const v = grid.rows[i]?.[j];
    assert(
      Number.isFinite(v) && v >= -500 && v < 9000,
      "Outside DEM or missing height",
    );
    return v;
  }
  const horizontal = (i) => mix(sample(i, col), sample(i, col + 1), x - col);
  return mix(horizontal(row), horizontal(row + 1), y - row);
}

export function smooth(values, step, sigma) {
  // Wrapped Gaussian, 3 sigma each side. The input excludes the duplicate endpoint.
  const r = Math.ceil((3 * sigma) / step),
    size = values.length;
  const kernel = Array.from({ length: 2 * r + 1 }, (_, i) =>
    Math.exp(-0.5 * (((i - r) * step) / sigma) ** 2),
  );
  const sum = kernel.reduce((a, b) => a + b);
  return values.map(
    (_, i) =>
      kernel.reduce((a, w, j) => a + w * values[(i + j - r + size) % size], 0) /
      sum,
  );
}
export function climb(values) {
  return values.reduce(
    (sum, v, i) => sum + Math.max(0, values[(i + 1) % values.length] - v),
    0,
  );
}

export function compile(entry, osm, grid) {
  const { season, event, layout, metres, turns, name, direction } = entry;
  assert(
    entry.osm.asOf === entry.gpDate + "T00:00:00Z" &&
      entry.gpDate.startsWith(season + "-") &&
      layout.endsWith("-" + season + "-v1"),
    "Stale season or snapshot",
  );
  assert(
    entry.osm.licence === "ODbL-1.0" &&
      entry.dem.licence === "COP-DEM-GLO-30-F" &&
      entry.dem.datum === "EGM2008" &&
      entry.sectors === null,
    "Unsupported rights, datum or splits",
  );
  assert(
    entry.facts.visa.startsWith("https://www.fia.com/") &&
      entry.facts.turns.startsWith("https://") &&
      entry.osm.query.includes("rel%28" + entry.osm.relation + "%29") &&
      entry.osm.query.includes(encodeURIComponent(entry.osm.asOf)) &&
      /^([0-9a-f]{32})(-\d+)?$/.test(entry.dem.etag) &&
      entry.dem.pixelWindowXYWH[2] === grid.rows[0].length &&
      entry.dem.pixelWindowXYWH[3] === grid.rows.length &&
      entry.dem.source.startsWith("https://copernicus-dem-30m.s3."),
    "Missing provenance",
  );
  assert(
    Number.isInteger(metres) &&
      metres > 1000 &&
      metres < 15000 &&
      Number.isInteger(turns) &&
      turns > 0 &&
      /^[\p{L} .-]+$/u.test(name),
    "Invalid specification",
  );
  const { line, course, marks } = route(entry, osm);
  assert(
    grid.dx > 0 &&
      grid.dy > 0 &&
      grid.dx <= 1 / 1800 &&
      Math.abs(grid.dy - 1 / 3600) < 1e-10,
    "Unexpected pixel spacing",
  );
  const n = Math.round(course.total / 25),
    step = course.total / n;
  const raw = Array.from({ length: n }, (_, i) => {
    const p = locate(course, i / n);
    return interpolate(grid, p.lon, p.lat);
  });
  const profiles = [20, 40, 80].map((s) => smooth(raw, step, s));
  const gains = profiles.map((z) => Math.round(climb(z))),
    elevation = profiles[1].map((h) => Math.round(h * 10));
  elevation.push(elevation[0]);
  return {
    season,
    event,
    layout,
    name,
    metres,
    turns,
    direction,
    asOf: entry.gpDate,
    relation: entry.osm.relation,
    line: encode(line),
    marks,
    elevation,
    gain: gains[1],
    sensitivity: [Math.min(...gains), Math.max(...gains)],
  };
}

export function generate(source = manifest) {
  assert(
    source.version === 1 && source.layouts.length > 0,
    "Wrong cache schema",
  );
  assert.equal(
    Object.keys(source.routes).length,
    source.layouts.length,
    "Incomplete route manifest",
  );
  const seen = new Set();
  return source.layouts.map((e) => {
    assert(
      /^[a-z0-9-]+$/.test(e.layout) &&
        /^[a-z-]+$/.test(e.event) &&
        !seen.has(e.season + "/" + e.event),
      "Duplicate or unsafe event",
    );
    seen.add(e.season + "/" + e.event);
    assert(
      source.routes[e.season + "/" + e.event] === e.layout,
      "Event/layout mismatch",
    );
    return compile(e, read("osm", e), read("dem", e));
  });
}
export function cache(write = false) {
  const target = local("../src/circuitCache.json");
  const output = JSON.stringify(generate()) + "\n";
  if (write) writeFileSync(target, output);
  else
    assert(
      sha(readFileSync(target)) === sha(output),
      "Stale circuit cache. Run npm run circuits and inspect the change.",
    );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  cache(process.argv[2] === "--write");
