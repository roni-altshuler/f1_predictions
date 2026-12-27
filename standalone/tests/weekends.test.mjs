import test from "node:test";
import assert from "node:assert/strict";
import db from "../src/weekends.json" with { type: "json" };
import {
  weekend,
  results,
  programme,
  timetable,
  lapTime,
  highlights,
} from "../src/weekends.ts";
import { verifiedRecord, ids } from "../src/model.ts";
import { checkWeekends } from "../weekends/check.mjs";

test("reviewed results belong to the correct season, layout and team", () => {
  checkWeekends();
  assert.deepEqual(
    db.meetings.map((m) => m.event),
    ["austria", "italy"],
  );
  for (const [id, round, venue, laps, driver, pole, lap, fast, order] of [
    [
      "austria",
      8,
      "Spielberg",
      71,
      "george-russell",
      "1:06.113",
      59,
      "1:10.374",
      ["george-russell", "max-verstappen", "kimi-antonelli"],
    ],
    [
      "italy",
      13,
      "Monza",
      53,
      "pierre-gasly",
      "1:21.786",
      53,
      "1:23.504",
      ["kimi-antonelli", "george-russell", "max-verstappen"],
    ],
  ]) {
    const m = weekend(2026, id);
    assert.deepEqual(
      [
        m.round,
        m.venue,
        m.laps,
        m.pole.driver,
        lapTime(m.pole.ms),
        m.fastest.lap,
        lapTime(m.fastest.ms),
        m.podium,
      ],
      [round, venue, laps, driver, pole, lap, fast, order],
    );
    assert.equal(m.fastest.driver, "kimi-antonelli");
    assert.deepEqual(
      order.map((d) => m.entries[d]),
      id === "austria"
        ? ["mercedes", "red-bull", "mercedes"]
        : ["mercedes", "mercedes", "red-bull"],
    );
    if (id === "italy") assert.equal(m.entries[driver], "alpine");
    assert.match(
      results(2026, id),
      /Sector splits, complete lap histories and telemetry are unavailable/,
    );
  }
  assert.equal(verifiedRecord(2026).settled, 0);
});
test("all ten venue starts convert correctly to UTC with no observed start claim", () => {
  for (const [event, friday] of [
    ["austria", ["13:30", "17:00"]],
    ["italy", ["12:30", "16:00"]],
  ]) {
    const m = weekend(2026, event);
    const clocks = (zone) =>
      [...timetable(m, zone).matchAll(/· (\d\d:\d\d)<\/time>/g)].map(
        (x) => x[1],
      );
    assert.deepEqual(clocks(m.zone), [...friday, "12:30", "16:00", "15:00"]);
    assert.deepEqual(clocks("UTC"), [
      ...friday.map((s) => Number(s.slice(0, 2)) - 2 + s.slice(2)),
      "10:30",
      "14:00",
      "13:00",
    ]);
  }
  assert.match(programme(2026), /Actual starts may differ/);
});
test("unreviewed events, earlier seasons and future seasons never inherit a result", () => {
  for (const y of [2025, 2026, 2027])
    for (const id of ids) {
      if (y === 2026 && ["austria", "italy"].includes(id)) continue;
      assert.equal(weekend(y, id), undefined);
      assert.doesNotMatch(
        results(y, id),
        /podium|Russell|Antonelli|Gasly|Verstappen|<time/,
      );
      if (y !== 2026) {
        assert.equal(highlights(y), "");
        assert.equal(programme(y), "");
      }
    }
});
test("bad provenance, chronology, identity, lap units and unexpected input fail closed", () => {
  for (const corrupt of [
    (d) => (d.scope = "pre-race"),
    (d) => (d.reviewedAt = "2026-06-28T12:00:00Z"),
    (d) => d.meetings.push(d.meetings[0]),
    (_, a, b) => (b.round = a.round),
    (_, a, b) => (b.layout = a.layout),
    (_, a, b) => (b.sources.schedule = a.sources.schedule),
    (_, a, b) => (a.sources.revision = b.sources.revision),
    (_, a) => (a.sources.revision.url = a.sources.revision.url.split("&")[0]),
    (_, a) => (a.sources.race.url = "https://example.org/"),
    (_, a) => (a.sources.race.publishedAt = a.starts.qualifying),
    (_, a) => (a.sources.qualifying.publishedAt = a.starts.race),
    (_, a) => (a.starts.fp3 = a.starts.race),
    (_, a) => (a.starts.fp1 = a.starts.fp1.replace("Z", "")),
    (_, a) => (a.podium[1] = a.podium[0]),
    (_, a) => (a.entries["george-russell"] = "unknown"),
    (_, a) => (a.fastest.ms = 70.374),
    (_, a) => (a.fastest.lap = a.laps + 1),
    (_, a) => (a.strategy = "<img>"),
    (_, a) => (a.telemetry = []),
    (_, a) => (a.sectorTimes = []),
  ]) {
    const copy = structuredClone(db);
    corrupt(copy, ...copy.meetings);
    assert.throws(() => checkWeekends(copy), String(corrupt));
  }
});

test("podium comparison goes forward and never infers ranks for missing drivers", () => {
  const early = results(2026, "austria"),
    late = results(2026, "italy");
  assert.doesNotMatch(early, /Compared with|Monza|P3 → P1/);
  assert.match(late, /Compared with Spielberg/);
  assert.match(late, /Kimi Antonelli<\/span><b>P3 → P1/);
  assert.match(late, /George Russell<\/span><b>P1 → P2/);
  assert.match(late, /Max Verstappen<\/span><b>P2 → P3/);
  assert.match(late, /Two races cannot establish a trend/);
});

test("weekend calendar limits sessions to the reviewed race and keeps practice schedule-only", () => {
  for (const id of ids) {
    const html = programme(2026, id);
    if (id !== "austria" && id !== "italy") {
      assert.match(html, /Session times unavailable/);
      assert.doesNotMatch(html, /<time|Winner|Pole|href/);
      continue;
    }
    const m = weekend(2026, id);
    assert.equal(html.match(/<details name="session">/g).length, 5);
    assert.equal(html.match(/Practice results unavailable/g).length, 3);
    assert.deepEqual(
      [...html.matchAll(/datetime="([^"]+)"/g)].map((match) => match[1]),
      Object.values(m.starts),
    );
    assert.ok(html.includes(db.drivers[m.pole.driver]));
    assert.ok(html.includes(db.drivers[m.podium[0]]));
    assert.ok(html.includes(`#/f1/2026/${id}/race/results`));
    assert.doesNotMatch(programme(2025, id), /<time|Winner|Pole|href/);
  }
});
