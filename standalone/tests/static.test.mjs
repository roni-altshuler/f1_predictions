import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { test } from "node:test";
import db from "../src/weekends.json" with { type: "json" };
import { serve } from "../serve.mjs";
test("release directory contains only self-contained pages with matching CSP pins", () => {
  assert.deepEqual(readdirSync("dist").sort(), ["404.html", "index.html"]);
  for (const file of ["404.html", "index.html"]) {
    const html = readFileSync("dist/" + file, "utf8");
    for (const tag of ["style", "script"]) {
      const matches = [
        ...html.matchAll(
          new RegExp("<" + tag + ">([\\s\\S]+?)</" + tag + ">", "g"),
        ),
      ];
      assert.equal(matches.length, 1);
      const hash = createHash("sha256").update(matches[0][1]).digest("base64");
      assert(html.includes(tag + "-src 'sha256-" + hash + "'"));
    }
    assert(html.includes("connect-src 'none'"));
    assert(
      !/git-lfs.github.com|\.json\b|motorsportverse\/|fastf1|openf1/i.test(
        html,
      ),
    );
    // Manual attribution, licence and evidence links only. All resource loads are still forbidden.
    assert.deepEqual(
      [...html.matchAll(/https?:\/\/[^"\s]+/g)].map((m) => m[0]).sort(),
      [
        ...db.meetings.flatMap((m) =>
          Object.values(m.sources).map((s) => s.url),
        ),
        "https://www.openstreetmap.org/copyright",
        "https://www.openstreetmap.org/relation/",
        "https://opendatacommons.org/licenses/odbl/1-0/",
        "https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf",
      ].sort(),
    );
    assert(!html.includes("generatedAt"));
    assert.doesNotMatch(
      html,
      /Aster|Rook|fictional|raceiq-watch-data|demo\/replay|demo\/strategy|normalizeFastF1|rightsReviewed|session_key|Sector1Time/i,
    );
    assert(html.includes("Formula One Licensing B.V."));
    assert.match(html, /George Russell/);
    assert.match(html, /Kimi Antonelli/);
    assert(
      html.includes(
        "data:image/png;base64," +
          readFileSync("docs/assets/raceiq.png", "base64"),
      ),
    );
    assert.equal(html.includes("data-recovery"), file === "404.html");
  }
});
test("loopback serves identical reviewed bytes and explicit recovery without redirects", async (t) => {
  const { server, origin } = await serve();
  t.after(() => server.close());
  const html = readFileSync("dist/index.html", "utf8"),
    recovery = readFileSync("dist/404.html", "utf8");
  for (const path of [
    "/",
    "/index.html",
    "/f1_predictions",
    "/f1_predictions/",
    "/f1_predictions/index.html",
    "/f1_predictions/?season=2024",
  ]) {
    const r = await fetch(origin + path);
    assert.equal(r.status, 200);
    assert.equal((await r.text()) === html, true);
  }
  for (const path of [
    "/package.json",
    "/inputs/season.json",
    "/motorsportverse/projects/f1/",
    "/f1_predictions/accuracy",
    ...Array.from({ length: 24 }, (_, i) =>
      ["", "/", "?season=2026", ".html"].map(
        (tail) => "/f1_predictions/race/" + (i + 1) + tail,
      ),
    ).flat(),
  ]) {
    const r = await fetch(origin + path, { redirect: "manual" });
    assert.equal(r.status, 404);
    assert.equal((await r.text()) === recovery, true);
  }
  assert.equal((await fetch(origin + "/", { method: "POST" })).status, 405);
});
