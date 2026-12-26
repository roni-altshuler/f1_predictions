import test from "node:test";
import assert from "node:assert/strict";
import { normalizeFastF1, GAP_MS } from "../weekends/local.mjs";

// Schema sentinels only. Arbitrary bench values do not represent any race.
const day = "2001-01-01T00:00:";
const stamp = (seconds) => day + String(seconds).padStart(2, "0") + "Z";
const identity = { year: 2001, event: "test-stand", session: "bench" };
const meta = Object.freeze({
  ...identity,
  driver: "probe",
  sessionStart: stamp(0),
  sessionEnd: stamp(15),
  cutoff: stamp(12),
  provenance: "synthetic-schema-check",
  rightsReviewed: true,
});
const row = (seconds, fields = {}) => ({
  ...identity,
  DriverNumber: "probe",
  Date: stamp(seconds),
  availableAt: stamp(seconds),
  Source: "car",
  Speed: 0,
  ...fields,
});
const lap = (overrides = {}) =>
  row(3, {
    Source: "lap",
    Speed: null,
    LapNumber: 1,
    LapTime: 3000,
    Sector1Time: 1000,
    Sector2Time: 1000,
    Sector3Time: 1000,
    ...overrides,
  });

test("offline telemetry preserves units, zeros, unknown values and provenance", () => {
  const input = Object.freeze(
    row(0, { Throttle: 104, nGear: 0, Brake: false, RPM: 0 }),
  );
  const output = normalizeFastF1(meta, [input]);
  assert.deepEqual(output, {
    ...meta,
    records: [
      {
        utc: stamp(0),
        availableAt: stamp(0),
        source: "car",
        gapBeforeMs: null,
        speedKmh: 0,
        gear: 0,
        brake: false,
        rpm: 0,
        throttlePct: null,
      },
    ],
  });
  assert.equal(input.Throttle, 104);
});

test("explicit missing and interpolated rows survive without filling holes", () => {
  const rows = normalizeFastF1(meta, [
    row(0),
    row(1, { Source: "missing", Speed: null }),
    row(2, { Source: "interpolation", Speed: 1, Throttle: 0 }),
    lap(),
    row(4),
  ]).records;
  assert.equal(GAP_MS, 1000);
  assert.equal(rows[1].source, "missing");
  assert.equal(rows[1].speedKmh, null);
  assert.equal(rows[2].source, "interpolation");
  assert.equal(rows[2].throttlePct, 0);
  assert.equal(rows[2].gapBeforeMs, 2000);
  assert.equal(rows[4].gapBeforeMs, 4000);
});

test("lap timing uses completed milliseconds and leaves absent sectors unknown", () => {
  const records = normalizeFastF1(meta, [lap({ Sector2Time: null })]).records;
  assert.deepEqual(records[0].sectorsMs, [1000, null, 1000]);
  assert.equal(records[0].lapMs, 3000);
  for (const bad of [
    { Sector1Time: 0 },
    { LapTime: 3.1 },
    { LapTime: 4000 },
    { Sector1Time: 999 },
    { Speed: 1 },
    { LapNumber: 0 },
  ]) {
    assert.throws(() => normalizeFastF1(meta, [lap(bad)]));
  }
  assert.throws(
    () =>
      normalizeFastF1(meta, [
        lap(),
        lap({ Date: stamp(7), availableAt: stamp(7) }),
      ]),
    /lap order/,
  );
});

test("review, identity and provenance must be explicit", () => {
  for (const change of [
    { rightsReviewed: false },
    { rightsReviewed: 1 },
    { provenance: " " },
    { year: 2002 },
    { driver: "" },
  ]) {
    assert.throws(() => normalizeFastF1({ ...meta, ...change }, [row(1)]));
  }
  for (const change of [
    { session: "other" },
    { event: "other" },
    { year: 2002 },
    { DriverNumber: "second" },
  ]) {
    assert.throws(
      () => normalizeFastF1(meta, [row(1), row(2, change)]),
      /Mixed/,
    );
  }
  assert.throws(() => normalizeFastF1(meta, []), /No records/);
});

test("UTC validation rejects impossible dates, regressions, duplicates and future publication", () => {
  const exact = stamp(12).replace("Z", ".000Z");
  assert.equal(
    normalizeFastF1(meta, [row(12, { Date: exact })]).records[0].utc,
    exact,
  );
  for (const bad of [
    row(2),
    row(1),
    row(16),
    row(13),
    row(3, { availableAt: stamp(2) }),
    row(3, { availableAt: stamp(13) }),
    row(3, { Date: day + "03" }),
    row(3, { Date: "2001-02-29T00:00:03Z" }),
  ]) {
    assert.throws(() => normalizeFastF1(meta, [row(2), bad]));
  }
  assert.throws(
    () => normalizeFastF1({ ...meta, sessionStart: stamp(2) }, [row(1)]),
    /out-of-session/i,
  );
  assert.throws(
    () => normalizeFastF1({ ...meta, sessionEnd: stamp(0) }, [row(0)]),
    /session window/,
  );
  assert.equal(
    normalizeFastF1({ ...meta, cutoff: stamp(18) }, [
      row(15, { availableAt: stamp(18) }),
    ]).records.length,
    1,
  );
});

test("telemetry rejects non-finite, mixed-format, unlabeled and out-of-range samples", () => {
  for (const change of [
    { Throttle: 101 },
    { nGear: 9 },
    { Brake: 100 },
    { RPM: Infinity },
    { Speed: -1 },
    { Speed: "0" },
    { Source: "pos" },
    { Source: "missing" },
    { LapTime: 1000 },
  ]) {
    assert.throws(() => normalizeFastF1(meta, [row(1, change)]));
  }
});
