import assert from "node:assert/strict";
import test from "node:test";
import { compareStops, strategy } from "../src/strategy.ts";

test("wear resets at each pit stop and the lower-loss plan changes", () => {
  const { one, two, result } = compareStops(0.08, 20);
  assert.equal(one.total.toFixed(1), "89.6");
  assert.equal(two.total.toFixed(1), "85.6");
  assert.equal(result, "Two stops save 4.0 s.");
  assert.equal(compareStops(0.08, 24).result, "Both plans cost the same.");
  assert.equal(compareStops(0.08, 40).result, "One stop saves 16.0 s.");
  assert.equal(compareStops(0, 20).result, "One stop saves 20.0 s.");
});

test("every slider combination matches lap-by-lap arithmetic in hundredths of a second", () => {
  for (let wear = 0; wear <= 15; wear++) {
    for (let pit = 10; pit <= 40; pit++) {
      const { one, two, result } = compareStops(wear / 100, pit);
      for (const [plan, stops] of [[one, 1], [two, 2]]) {
        let loss = 0;
        for (let lap = 0; lap < 60; lap++) {
          loss += wear * (lap % (stops === 1 ? 30 : 20));
        }
        assert.equal(Math.round(plan.total * 100), loss + stops * pit * 100);
      }
      assert.equal(result === "Both plans cost the same.", wear * 3 === pit);
    }
  }
});

test("the initial panel explains its scope and exposes labeled native controls", () => {
  const html = strategy();
  assert.match(html, /Synthetic educational illustration/);
  for (const input of ["strategy-wear", "strategy-pit"]) {
    assert.ok(html.includes(`<label for="${input}">`));
    assert.ok(html.includes(`<input id="${input}" type="range"`));
  }
  assert.match(html, /role="status"/);
  assert.match(html, /Two stops save 4\.0 s\./);
  assert.match(html, /89\.6 s/);
  assert.match(html, /85\.6 s/);
});
