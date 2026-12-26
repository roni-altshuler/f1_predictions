// Local normalized records only. Caller reviews source rights. Times are ISO UTC.
// Date is sample time or lap end. availableAt includes all interpolation inputs.
export const GAP_MS = 1000;
const channels = ["Speed", "nGear", "Throttle", "Brake", "RPM"];
const timing = ["LapTime", "Sector1Time", "Sector2Time", "Sector3Time"];
const kinds = ["car", "interpolation", "missing"];
const ids = ["year", "event", "session"];

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function utc(s) {
  const ms = Date.parse(s);
  check(typeof s === "string" && Number.isFinite(ms), "Invalid UTC timestamp");
  const full = s.replace(/(T\d\d:\d\d:\d\d)Z$/, "$1.000Z");
  check(new Date(ms).toISOString() === full, "Expected ISO UTC");
  return ms;
}

function optional(v, valid) {
  check(v == null || valid(v), "Invalid sample or duration");
  return v ?? null;
}

const positive = (v) => Number.isSafeInteger(v) && v > 0;
const physical = (v) => Number.isFinite(v) && v >= 0;
const text = (v) => typeof v === "string" && v.length > 0 && v.trim() === v;
const absent = (row, keys) => keys.every((k) => row[k] == null);

function sample(row) {
  const { Source, Speed, nGear, Throttle, Brake, RPM } = row;
  check(kinds.includes(Source), "Unexpected source");
  check(absent(row, timing), "Timing belongs at lap end");
  check(
    absent(row, channels) === (Source === "missing"),
    "Invalid missing sample",
  );
  const pct = Throttle === 104 ? null : Throttle;
  return {
    speedKmh: optional(Speed, physical),
    gear: optional(nGear, (v) => Number.isInteger(v) && v >= 0 && v <= 8),
    throttlePct: optional(pct, (v) => physical(v) && v <= 100),
    brake: optional(Brake, (v) => typeof v === "boolean"),
    rpm: optional(RPM, physical),
  };
}

function lap(row, elapsed, lastLap) {
  const lapNumber = row.LapNumber;
  check(positive(lapNumber) && lapNumber > lastLap, "Invalid lap order");
  check(absent(row, channels), "Mixed lap and car samples");
  const [lapMs, ...sectorsMs] = timing.map((k) => optional(row[k], positive));
  const sum = sectorsMs.reduce((a, b) => a + (b ?? 0), 0);
  check(elapsed > 0 && (lapMs ?? sum) <= elapsed, "Impossible elapsed time");
  if (lapMs !== null) {
    const fits = sectorsMs.includes(null) ? sum < lapMs : sum === lapMs;
    check(fits, "Sector total conflicts with lap");
  }
  return { lapNumber, lapMs, sectorsMs };
}

export function normalizeFastF1(meta, records) {
  const { year, event, session, driver, provenance } = meta;
  check(meta.rightsReviewed === true, "Missing rights review");
  check(
    [event, session, driver, provenance].every(text),
    "Missing identity or provenance",
  );
  const start = utc(meta.sessionStart),
    end = utc(meta.sessionEnd),
    limit = utc(meta.cutoff);
  check(new Date(start).getUTCFullYear() === year, "Wrong session year");
  check(start < end && start <= limit, "Invalid session window");
  check(Array.isArray(records) && records.length > 0, "No records");
  let previous = -Infinity,
    lastCar = null,
    lastLap = 0,
    lastFinish = start;
  const rows = [];
  for (const row of records) {
    const same = ids.every((k) => row?.[k] === meta[k]);
    check(same && row.DriverNumber === driver, "Mixed session or driver");
    const { Date: stamp, availableAt, Source: source } = row;
    const time = utc(stamp),
      available = utc(availableAt);
    check(time >= start && time <= end, "Out-of-session row");
    check(time > previous, "Unordered or duplicate timestamp");
    check(
      time <= available && available <= limit,
      "Invalid availability or cutoff",
    );
    previous = time;
    const base = { utc: stamp, availableAt, source };
    if (source === "lap") {
      const data = lap(row, time - lastFinish, lastLap);
      rows.push({ ...base, ...data });
      lastLap = data.lapNumber;
      lastFinish = time;
    } else {
      // Synthetic or absent rows must never hide a gap in observed car data.
      const delta = lastCar === null ? 0 : time - lastCar;
      const gapBeforeMs = delta > GAP_MS ? delta : null;
      rows.push({ ...base, gapBeforeMs, ...sample(row) });
      if (source === "car") lastCar = time;
    }
  }
  const { sessionStart, sessionEnd, cutoff, rightsReviewed } = meta;
  const identity = { year, event, session, driver, provenance, rightsReviewed };
  return { ...identity, sessionStart, sessionEnd, cutoff, records: rows };
}
