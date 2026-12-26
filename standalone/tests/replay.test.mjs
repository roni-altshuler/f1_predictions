import assert from "node:assert/strict";
import test from "node:test";
import { mountReplay, replay, replayFrame } from "../src/replay.ts";

test("the fictional replay starts at lap one with labelled native controls", () => {
  const html = replay();
  assert.match(html, /<h2[^>]*>Synthetic illustration<\/h2>/);
  assert.match(html, /for="replay-lap">Lap<\/label>/);
  assert.match(html, /min="1" max="8" step="1" value="1"/);
  assert.match(html, /for="replay-speed">Speed<\/label>/);
  assert.match(html, /id="replay-toggle">Play<\/button>/);
  assert.deepEqual(
    [...html.matchAll(/data-car="(\w+)"/g)].map((m) => m[1]),
    ["Aster", "Rook", "Vale"],
  );
  assert.match(html, /\+5\.6 s/);
  assert.match(html, /\+12\.7 s/);
  assert.doesNotMatch(html, /https?:|probabilit|%|autoplay/i);
});

test("pit stops, caution laps and lead changes line up with the markers", () => {
  const checkpoints = [
    ["ARV", "Green flag", ""],
    ["ARV", "Green flag", ""],
    ["RVA", "Green flag", "Aster"],
    ["RVA", "Green flag", ""],
    ["RVA", "Caution", ""],
    ["RAV", "Caution", "Vale"],
    ["ARV", "Green flag", "Rook"],
    ["ARV", "Finish", ""],
  ];
  checkpoints.forEach(([order, flag, pit], index) => {
    const frame = replayFrame(index + 1, 1200);
    assert.equal(frame.flag, flag);
    assert.equal(frame.rows.map((row) => row.car[0]).join(""), order);
    assert.equal(
      frame.rows
        .filter((row) => row.pitOffset !== null)
        .map((row) => row.car)
        .join(),
      pit,
    );
    assert.equal(frame.rows[0].offset, 0);
    assert.equal(frame.rows[0].gap, 0);
    assert.ok(frame.rows[2].gap > frame.rows[1].gap && frame.rows[1].gap > 0);
  });
});

test("intermediate positions keep gaps relative to the leading car and passes on separate lanes", () => {
  for (let tick = 100; tick <= 800; tick++) {
    const { rows } = replayFrame(tick / 100, 1200);
    for (const [i, row] of rows.entries()) {
      assert.ok(Math.abs(rows[0].offset - row.offset - 14 * row.gap) < 1e-9);
      assert.ok(row.gap >= 0);
      if (i && rows[i - 1].offset - row.offset < 32) {
        assert.notEqual(rows[i - 1].pitOffset === null, row.pitOffset === null);
      }
    }
  }
});

test("playback respects speed, manual scrubs, reduced motion, end and route cleanup", (t) => {
  const frames = new Map();
  let id = 0;
  const tick = (time) => {
    assert.equal(frames.size, 1);
    const [run] = frames.values();
    frames.clear();
    run(time);
  };
  const controls = Object.fromEntries(
    [
      "toggle",
      "speed",
      "order",
      "lap",
      "story",
      "flag",
      "progress",
      "track",
    ].map((name) => [
      `#replay-${name}`,
      Object.assign(new EventTarget(), {
        classList: { toggle() {} },
        setAttribute() {},
      }),
    ]),
  );
  const markers = ["Aster", "Rook", "Vale"].map((car) => ({
    dataset: { car },
    setAttribute(key, value) {
      this[key] = value;
    },
  }));
  const root = {
    querySelector: (id) => controls[id],
    querySelectorAll: () => markers,
  };
  const reduced = Object.assign(new EventTarget(), { matches: true });
  const globals = {
    requestAnimationFrame: (fn) => {
      frames.set(++id, fn);
      return id;
    },
    cancelAnimationFrame: (id) => frames.delete(id),
    document: Object.assign(new EventTarget(), { querySelector: () => root }),
    window: { matchMedia: () => reduced },
  };
  t.after(() => {
    for (const name of Object.keys(globals)) delete globalThis[name];
  });
  Object.assign(globalThis, globals);
  t.mock.method(performance, "now", () => 0);
  controls["#replay-track"].getTotalLength = () => 1200;
  controls["#replay-track"].getPointAtLength = (x) => ({ x, y: 205 });
  controls["#replay-speed"].value = "2";
  const toggle = controls["#replay-toggle"];
  const click = () => toggle.dispatchEvent(new Event("click"));
  const seek = (value) => {
    controls["#replay-lap"].valueAsNumber = value;
    controls["#replay-lap"].dispatchEvent(new Event("input"));
  };
  const dispose = mountReplay();
  assert.equal(frames.size, 0);
  click();
  assert.equal(toggle.textContent, "Pause");
  tick(1500);
  assert.equal(markers[0].transform, undefined);
  tick(2250);
  assert.equal(controls["#replay-progress"].textContent, "Lap 2 of 8");
  click();
  assert.equal(frames.size, 0);
  click();
  seek(3);
  assert.equal(frames.size, 0);
  assert.equal(toggle.textContent, "Play");
  assert.match(controls["#replay-order"].innerHTML, /Aster[\s\S]*Pit lane/);
  assert.match(markers[0].transform, / 157\)/);
  seek(5);
  assert.equal(controls["#replay-flag"].textContent, "Caution");
  seek(7);
  click();
  tick(2250);
  assert.equal(frames.size, 0);
  assert.equal(controls["#replay-flag"].textContent, "Finish");
  click();
  assert.equal(controls["#replay-progress"].textContent, "Lap 1 of 8");
  reduced.matches = false;
  const start = markers[0].transform;
  tick(1500);
  assert.notEqual(markers[0].transform, start);
  dispose();
  click();
  assert.equal(frames.size, 0);
});
