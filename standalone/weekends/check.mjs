// No downloads. Validate a small, reviewed editorial snapshot before bundling.
import assert from "node:assert/strict";
import data from "../src/weekends.json" with { type: "json" };
import { findCircuit } from "../src/circuit.ts";
import { ids } from "../src/model.ts";
const keys = (x, list) =>
  assert.deepEqual(Object.keys(x).sort(), list.split(" ").sort());
function instant(value) {
  assert.match(value, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  const t = Date.parse(value);
  assert.equal(new Date(t).toISOString(), value.replace("Z", ".000Z"));
  return t;
}
const names = {
  schedule: ["www.redbullring.com", "www.monzanet.it"],
  qualifying: ["press.pirelli.com"],
  race: ["press.pirelli.com"],
  team: ["www.mercedesamgf1.com"],
  revision: ["en.wikipedia.org"],
};
export function checkWeekends(db = data) {
  keys(db, "schema series scope reviewedAt drivers constructors meetings");
  assert.equal(db.schema, 1);
  assert.equal(db.series, "f1");
  assert.equal(db.scope, "retrospective");
  const reviewed = instant(db.reviewedAt);
  for (const dict of [db.drivers, db.constructors])
    for (const [id, name] of Object.entries(dict)) {
      assert.match(id, /^[a-z]+(?:-[a-z]+)*$/);
      assert.match(name, /^[\p{L} .’-]+$/u);
    }
  const seen = new Set(),
    rounds = new Set();
  // Pin the reviewed venue and exact secondary reference. Neither is derived from round.
  const evidence = {
    "f1/2026/austria": [
      "Spielberg",
      "Europe/Vienna",
      "www.redbullring.com",
      "2026_Austrian_Grand_Prix",
      "1390669588",
    ],
    "f1/2026/italy": [
      "Monza",
      "Europe/Rome",
      "www.monzanet.it",
      "2026_Italian_Grand_Prix",
      "1387348366",
    ],
  };
  assert(db.meetings.length);
  for (const m of db.meetings) {
    keys(
      m,
      "season event round venue zone layout starts entries laps podium pole fastest strategy sources",
    );
    const id = `${db.series}/${m.season}/${m.event}`;
    assert(!seen.has(id) && ids.includes(m.event));
    seen.add(id);
    const round = m.season + "/" + m.round;
    assert(!rounds.has(round));
    rounds.add(round);
    assert(Object.hasOwn(evidence, id));
    const [venue, zone, host, article, revision] = evidence[id];
    assert.equal(m.venue, venue);
    assert.equal(m.zone, zone);
    assert.equal(new URL(m.sources.schedule.url).hostname, host);
    assert.equal(
      m.sources.revision.url,
      `https://en.wikipedia.org/w/index.php?title=${article}&oldid=${revision}`,
    );
    const layout = findCircuit(m.season, m.event, m.layout);
    assert(
      layout && layout.asOf === m.starts.race.slice(0, 10),
      "layout date mismatch",
    );
    assert.match(m.venue, /^[\p{L} .’-]+$/u);
    assert.match(m.strategy, /^[\p{L}0-9 ,.‘’–-]+$/u);

    const sessions = "fp1 fp2 fp3 qualifying race";
    keys(m.starts, sessions);
    let last = 0;
    for (const key of sessions.split(" ")) {
      const time = instant(m.starts[key]);
      assert(
        time > last &&
          time >= instant(m.starts.race) - 3 * 86400000 &&
          time < reviewed &&
          new Date(time).getUTCFullYear() === m.season,
      );
      last = time;
    }
    for (const [driver, team] of Object.entries(m.entries)) {
      assert(
        Object.hasOwn(db.drivers, driver) &&
          Object.hasOwn(db.constructors, team),
      );
    }
    assert.equal(m.podium.length, 3);
    assert.equal(new Set(m.podium).size, 3);
    for (const d of [...m.podium, m.pole.driver, m.fastest.driver])
      assert(Object.hasOwn(m.entries, d));
    keys(m.fastest, "driver ms lap");
    keys(m.pole, "driver ms");
    for (const n of [m.round, m.laps, m.pole.ms, m.fastest.ms, m.fastest.lap])
      assert(Number.isSafeInteger(n) && n > 0);
    assert(m.fastest.lap <= m.laps);
    keys(m.sources, Object.keys(names).join(" "));
    for (const [kind, source] of Object.entries(m.sources)) {
      keys(source, "url publishedAt");
      const u = new URL(source.url);
      assert(
        names[kind].includes(u.hostname) &&
          u.protocol === "https:" &&
          !u.username &&
          !u.password &&
          !u.port &&
          u.href === source.url,
      );
      assert(!/["'<>\s]/.test(source.url));
      if (source.publishedAt === null)
        assert(["schedule", "team"].includes(kind));
      else {
        const published = instant(source.publishedAt);
        if (kind === "qualifying") assert(published < instant(m.starts.race));
        assert(
          published <= reviewed &&
            published >
              instant(
                kind === "qualifying" ? m.starts.qualifying : m.starts.race,
              ),
        );
      }
    }
  }
}
