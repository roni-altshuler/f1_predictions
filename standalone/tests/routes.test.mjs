import assert from "node:assert/strict";
import test from "node:test";
import {
  archiveYear,
  calendarFor,
  coverage,
  ids,
  pageFor,
  pathFor,
  raceViews,
  readRoute,
  searchRaces,
  sections,
  title,
  verifiedRecord,
  years,
} from "../src/model.ts";
import {
  buildWatchIcs,
  reminderTitle,
  validReminder,
} from "../src/calendar.ts";
import {
  recordView,
  summarize,
  uniqueWinner,
  winnerTimeline,
  winnerWeeks,
} from "../src/trackRecord.ts";

const races = [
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
];
const unknown = { kind: "unknown" };
const historyRoute = (year) => ({ kind: "section", year, section: "history" });
const emptyRecord = { correct: 0, settled: 0, accuracy: null };

test("all archive seasons and section links resolve without inventing event histories", () => {
  assert.equal(archiveYear, 2026);
  assert.deepEqual(
    years,
    Array.from({ length: 15 }, (_, i) => 2026 - i),
  );
  assert.deepEqual(sections, ["history", "calendar", "telemetry", "record"]);
  assert.deepEqual(readRoute(""), historyRoute(2026));
  for (const year of years) {
    assert.deepEqual(readRoute("", `?season=${year}`), historyRoute(year));
    assert.equal(pageFor(year), `#/f1/${year}/history`);
    for (const section of sections) {
      const hash = `#/f1/${year}/${section}`;
      assert.equal(pageFor(year, section), hash);
      assert.deepEqual(readRoute(hash), { kind: "section", year, section });
    }
    assert.deepEqual(verifiedRecord(year), emptyRecord);
  }
});

test("every race view and watch link is scoped to its own archive year", () => {
  assert.deepEqual(ids, races);
  assert.deepEqual(raceViews, [
    "results",
    "pre-race",
    "circuit",
    "replay",
    "strategy",
    "telemetry",
    "record",
  ]);
  for (const id of races) {
    for (const year of years) {
      const watch = `#/f1/${year}/calendar/${id}`;
      if (year === 2026) assert.equal(calendarFor(id), watch);
      assert.deepEqual(
        readRoute(watch),
        year === 2026
          ? { kind: "section", year, section: "calendar", selected: id }
          : unknown,
      );
      for (const view of raceViews) {
        const hash = `#/f1/${year}/${id}/race/${view}`;
        const calendar = `${watch}/${view}`;
        if (year === 2026) assert.equal(calendarFor(id, view), calendar);
        assert.deepEqual(
          readRoute(calendar),
          year === 2026
            ? {
                kind: "section",
                year,
                section: "calendar",
                selected: id,
                returnView: view,
              }
            : unknown,
        );
        if (year === 2026) assert.equal(pathFor(id, view), hash);
        assert.deepEqual(
          readRoute(hash),
          year === 2026 ? { kind: "event", year, id, view } : unknown,
        );
      }
    }
  }
});

test("malformed links stay unknown until the visitor chooses a valid destination", () => {
  for (const hash of [
    "#/f1/2011/history",
    "#/f1/2027/calendar",
    "#/f1/2026/calendar/unknown",
    "#/f1/2026/calendar/unknown/results",
    "#/f1/2026/calendar/austria/sprint",
    "#/f1/2026/calendar/austria/results/extra",
    "#/f1/2026/calendar/austria/https://example.org",
    "#/f1/2027/calendar/bahrain/pre-race",
    "#/f1/2026/16/race/pre-race",
    "#/f1/2026/italy/sprint/replay",
    "#/f1/2025/italy/race/results",
    "#/f1/2026/italy/race/results/2025",
    "#/f1/2026/italy/race/pre-race/",
    "#/f1/2026/../history",
    "#/f1/2026/%zz",
    "#/f1/2026/record?view=all",
  ]) {
    assert.deepEqual(readRoute(hash, "?season=2024"), unknown);
  }
  for (const search of [
    "?season=2011",
    "?season=2027",
    "?round=1",
    "?season=2024&season=2025",
  ]) {
    assert.deepEqual(readRoute("", search), unknown);
  }
  assert.deepEqual(
    readRoute(pageFor(2024), "?season=2019"),
    historyRoute(2024),
  );
});

test("alphabetical search normalizes case, spaces and hyphens and retains held entries", () => {
  assert.deepEqual(searchRaces("  "), races);
  assert.deepEqual(searchRaces("  AuST "), ["australia", "austria"]);
  assert.deepEqual(searchRaces("great --   BRIT"), ["great-britain"]);
  assert.deepEqual(searchRaces("United States"), ["united-states"]);
  assert.deepEqual(searchRaces("singapore"), ["singapore"]);
  assert.deepEqual(searchRaces(".*"), []);
  assert.equal(title("abu-dhabi"), "Abu Dhabi");
  assert.match(coverage("bahrain"), /No original forecast.*different venues/);
  assert.match(coverage("singapore"), /different event.*starting grid/);
  assert.match(coverage("italy"), /no independently verified forecast/i);
});

function record(id, overrides = {}) {
  return {
    id,
    season: 2026,
    round: 1,
    scope: "race",
    date: "2026-03-01",
    status: "scored",
    predictedWinner: "A",
    actualWinner: "A",
    correct: true,
    modelVersion: "v1",
    ...overrides,
  };
}

test("duplicate IDs, held records and contradictory results never inflate accuracy", () => {
  const invalid = [
    record("duplicate"),
    record("duplicate", { round: 2 }),
    record("held", { status: "held" }),
    record("pending", { status: "pending" }),
    record("contradiction", { actualWinner: "B" }),
    record("bad-date", { date: "2026-02-29" }),
    record("no-date", { date: null }),
    record("missing", { predictedWinner: null, actualWinner: null }),
  ];
  assert.deepEqual(summarize(invalid, 2026, "race"), emptyRecord);
  const records = [
    ...invalid,
    record("first"),
    record("first", { season: 2025 }),
    record("first", { scope: "sprint" }),
    record("second", { actualWinner: "B", correct: false }),
  ];
  assert.deepEqual(summarize(records, 2026, "race"), {
    correct: 1,
    settled: 2,
    accuracy: 50,
  });
  assert.deepEqual(summarize(records, 2025, "race"), {
    correct: 1,
    settled: 1,
    accuracy: 100,
  });
  assert.deepEqual(summarize(records, 2026, "race", "comparison"), emptyRecord);
  assert.deepEqual(
    winnerTimeline(records, 2026, "race").map((p) => [
      p.date,
      p.settled,
      p.accuracy,
    ]),
    [["2026-03-01", 2, 50]],
  );
  assert.deepEqual(winnerWeeks(records, 2026, "race"), [
    { week: "2026-02-23", correct: 1, settled: 2 },
  ]);
});

test("saved comparisons cannot override a hold or create a verified score", () => {
  const savedComparison = {
    predictedWinner: "X",
    actualWinner: "X",
    correct: true,
    status: "compared",
  };
  const held = record("held", {
    status: "held",
    reason: "Event mismatch",
    savedComparison,
  });
  const missing = record("missing", {
    status: "missing",
    date: null,
    savedComparison,
  });
  assert.equal(recordView(held, "comparison").correct, null);
  assert.equal(recordView(held, "comparison").reason, "Event mismatch");
  assert.deepEqual(summarize([held, missing], 2026, "race"), emptyRecord);
  assert.deepEqual(summarize([held, missing], 2026, "race", "comparison"), {
    correct: 1,
    settled: 1,
    accuracy: 100,
  });
  assert.deepEqual(
    winnerTimeline([held, missing], 2026, "race", "comparison"),
    [],
  );
  const rows = [
    { id: "X", actual: 1, predicted: 2 },
    { id: "Y", actual: 2, predicted: 1 },
  ];
  assert.equal(uniqueWinner(rows, "actual"), "X");
  assert.equal(uniqueWinner(rows, "predicted"), "Y");
  assert.equal(uniqueWinner([...rows, { id: "Z", actual: 1 }], "actual"), null);
  assert.equal(uniqueWinner([...rows, { id: "X", actual: 3 }], "actual"), null);
});

const now = new Date("2026-02-01T00:02:03+01:00");
const watch = { year: 2026, id: "abu-dhabi", day: "2028-02-29" };

test("watch days use an exclusive next-day end across leap days and year boundaries", () => {
  for (const [day, end] of [
    ["1900-01-01", "19000102"],
    ["2000-02-28", "20000229"],
    ["2028-02-29", "20280301"],
    ["2025-02-28", "20250301"],
    ["2026-12-31", "20270101"],
    ["9998-12-31", "99990101"],
  ]) {
    const reminder = { ...watch, day };
    assert.equal(validReminder(reminder), true);
    const ics = buildWatchIcs([reminder], now);
    const lines = ics.split("\r\n");
    assert.equal(lines[0], "BEGIN:VCALENDAR");
    assert.deepEqual(lines.slice(-3), ["END:VEVENT", "END:VCALENDAR", ""]);
    assert.ok(lines.includes("DTSTAMP:20260131T230203Z"));
    assert.ok(lines.includes("DTSTART;VALUE=DATE:" + day.replaceAll("-", "")));
    assert.ok(lines.includes("DTEND;VALUE=DATE:" + end));
    assert.ok(lines.includes("SUMMARY:RaceIQ watch day - 2026 Abu Dhabi"));
    assert.ok(
      lines.includes(
        "DESCRIPTION:Personal reminder only. No official race time is implied.",
      ),
    );
    assert.ok(
      lines.every(
        (line) => Buffer.byteLength(line) <= 75 && !/[\r\n]/.test(line),
      ),
    );
  }
});

test("duplicate watch UIDs are refused while distinct seasons, links and days remain separate", () => {
  assert.throws(
    () => buildWatchIcs([watch, { ...watch }], now),
    /Duplicate reminder/,
  );
  const season = { ...watch, id: null };
  assert.equal(reminderTitle(watch), "2026 · Abu Dhabi");
  assert.equal(reminderTitle(season), "2026 · Season archive");
  const reminders = [
    watch,
    season,
    { ...season, year: 2024 },
    { ...watch, day: "2028-03-01" },
    ...races.slice(1).map((id) => ({ ...watch, id })),
  ];
  const ics = buildWatchIcs(reminders, now);
  const uids = ics.split("\r\n").filter((line) => line.startsWith("UID:"));
  assert.equal(new Set(uids).size, reminders.length);
  assert.deepEqual(uids.slice(0, 4), [
    "UID:watch-2026-abu-dhabi-20280229@raceiq.invalid",
    "UID:watch-2026-archive-20280229@raceiq.invalid",
    "UID:watch-2024-archive-20280229@raceiq.invalid",
    "UID:watch-2026-abu-dhabi-20280301@raceiq.invalid",
  ]);
  assert.equal(
    buildWatchIcs(reminders, new Date("2027-01-01"))
      .split("\r\n")
      .filter((line) => line.startsWith("UID:"))
      .join(),
    uids.join(),
  );
});

test("calendar rejects invalid dates, cross-season races and unsafe text before serialization", () => {
  assert.throws(() => buildWatchIcs([], now), /Invalid reminder/);
  assert.throws(
    () => buildWatchIcs([watch], new Date(NaN)),
    /Invalid reminder/,
  );
  for (const change of [
    { year: 2025 },
    { year: 2011, id: null },
    { year: 2027, id: null },
    { id: "unknown" },
    { id: "italy;foo,bar" },
    { id: "italy\r\nSUMMARY:forged" },
    { id: "italy\\nfoo" },
    { year: "2026\r\nBEGIN:VEVENT" },
    ...[
      "",
      null,
      "2026-2-1",
      "2026-02-29",
      "1900-02-29",
      "2024-04-31",
      "2026-00-01",
      "1899-12-31",
      "9999-01-01",
      "2026-01-01T00:00Z",
      "2026-01-01\r\nEND:VEVENT",
    ].map((day) => ({ day })),
  ]) {
    const invalid = { ...watch, ...change };
    assert.equal(validReminder(invalid), false);
    assert.throws(
      () => buildWatchIcs([watch, invalid], now),
      /Invalid reminder/,
    );
  }
});
