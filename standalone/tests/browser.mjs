import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";

import { findCircuit } from "../src/circuit.ts";
import { decode } from "../src/geometry.ts";
import { serve } from "../serve.mjs";
import { calendarFor, ids, pathFor, raceViews, title } from "../src/model.ts";
const { server, origin } = await serve();
const executablePath =
  process.env.CHROMIUM_PATH ??
  (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
const browser = await chromium.launch({ executablePath }).catch((e) => {
  server.close();
  throw e;
});
const axe = readFileSync(
  createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  "utf8",
);
const errors = [],
  violations = [];
let scans = 0;
function observe(p) {
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("404 (Not Found)"))
      errors.push(m.text());
  });
  return p.route("**/*", (r) => {
    const url = r.request().url();
    if (r.request().isNavigationRequest() && url.startsWith(origin + "/"))
      return r.continue();
    errors.push(url);
    return r.abort();
  });
}
async function exercise(width) {
  const p = await browser.newPage({
    viewport: { width, height: width < 400 ? 844 : 940 },
    hasTouch: width < 400,
    isMobile: width < 400,
    reducedMotion: "reduce",
  });
  await observe(p);
  const start = origin + (width === 1440 ? "/" : "/f1_predictions/");
  const locator = (s) => p.locator(s);
  const primary = (name) =>
    locator("#primary").getByRole("link", { name, exact: true }).click();
  const local = (name) =>
    locator(".local").getByRole("link", { name, exact: true }).click();
  const visible = (text) =>
    p.getByText(text).filter({ visible: true }).first().waitFor();
  const press = (k) => p.keyboard.press(k);
  const check = async (label, scan = true) => {
    const dim = await p.evaluate(() => [
      innerWidth,
      document.documentElement.scrollWidth,
    ]);
    assert.deepEqual(
      dim,
      [width, width],
      label + " layout at " + width + ": " + dim,
    );
    assert.equal(await locator("h1").count(), 1);
    if (process.env.QA_DIR && [390, 1440].includes(width)) {
      await p.screenshot({
        path: resolve(process.env.QA_DIR, label + "-" + width + ".png"),
        fullPage: true,
      });
    }
    if (scan && [390, 1440].includes(width)) {
      if (!(await p.evaluate(() => !!window.axe))) await p.evaluate(axe);
      const v = await p.evaluate(async () =>
        (
          await window.axe.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
          })
        ).violations.map((x) => [
          x.id,
          x.nodes.map((n) => [n.target, n.failureSummary]),
        ]),
      );
      scans++;
      if (v.length) violations.push([width, label, v]);
    }
  };
  await p.goto(start);
  await visible("Race centre");
  assert.equal(
    await locator(".brand img").evaluate((el) => el.naturalWidth),
    384,
  );
  await check("home");
  await press("Tab");
  assert.equal(await locator(".skip:focus-visible").count(), 1);
  await press("Enter");
  assert.equal(await p.evaluate(() => document.activeElement.id), "content");
  await press("Tab");
  assert.equal(await locator(".cta:focus-visible").count(), 1);
  await press("Enter");
  await visible("Race podium");
  assert.equal(await locator("h1").innerText(), "Austria");
  assert.deepEqual(await locator(".podium strong").allTextContents(), [
    "George Russell",
    "Max Verstappen",
    "Kimi Antonelli",
  ]);
  assert.equal(await locator("#schedule time").count(), 5);
  await visible("1:06.113");
  await visible("1:10.374");
  await visible(/28 Jun · 15:00/);
  assert.equal(await locator(".comparison").count(), 0);
  await check("austria-results");
  await primary("Calendar");
  await visible("Austria calendar");
  const back = p.getByRole("link", { name: /Back to Austria · Results/ });
  assert.equal(new URL(p.url()).hash, calendarFor("austria", "results"));
  assert.equal(await locator("h1:focus").count(), 1);
  assert.deepEqual(await locator("nav [aria-current]").allTextContents(), [
    "Calendar",
  ]);
  assert.equal(await locator("#watch-event").inputValue(), "austria");
  await p.reload();
  await back.waitFor();
  const sessions = locator(".season-dates summary");
  assert.equal(await sessions.count(), 5);
  await visible(/26 Jun · 13:30/);
  await sessions.first().press("Enter");
  await visible(/Practice results unavailable/);
  await sessions.nth(3).press("Space");
  await visible(/Pole · .*1:06.113/);
  assert.equal(await locator(".season-dates details[open]").count(), 1);
  await check("weekend");
  await sessions.last().press("Enter");
  await visible("Winner · George Russell");
  await back.press("Enter");
  await visible("Race podium");
  assert.equal(await locator("h1:focus").innerText(), "Austria");
  await p.goBack();
  await visible("Austria calendar");
  await p.goForward();
  await visible("Race podium");
  assert.equal(new URL(p.url()).hash, pathFor("austria", "results"));
  await locator("#clock").focus();
  await press("End");
  await press("Enter");
  await visible(/28 Jun · 13:00/);
  await locator(".evidence summary").press("Enter");
  assert.equal(await locator(".evidence a").count(), 5);
  await check("austria-utc");
  await locator("#event").selectOption("italy");
  await visible("Pierre Gasly");
  await visible("1:21.786");
  await visible("1:23.504");
  assert.deepEqual(await locator(".podium strong").allTextContents(), [
    "Kimi Antonelli",
    "George Russell",
    "Max Verstappen",
  ]);
  assert.equal(await locator("#clock").inputValue(), "Europe/Rome");
  await visible(/6 Sept? · 15:00/);
  await visible("P3 → P1");
  await check("italy-results");
  await locator(".comparison a").click();
  await visible("1:06.113");
  await p.goBack();
  await visible("1:21.786");
  await locator(".recap aside a").click();
  await visible("Monza");
  await primary("Calendar");
  await visible("Italy calendar");
  await visible(/6 Sept? · 15:00/);
  assert.equal(await locator("#watch-event").inputValue(), "italy");
  await sessions.last().press("Enter");
  await visible("Winner · Kimi Antonelli");
  await p.getByRole("link", { name: /Back to Italy · Circuit/ }).click();
  await visible("Monza");
  assert.equal(new URL(p.url()).hash, pathFor("italy", "circuit"));
  await local("Pre-race");
  await visible("Forecast withheld");
  assert.doesNotMatch(
    await locator("main").innerText(),
    /Russell|Gasly|Verstappen|Antonelli/,
  );
  await local("Results");
  await visible("Race podium");
  await locator("#event").selectOption("belgium");
  await visible("Results unavailable");
  assert.equal(await locator(".podium, #schedule, .outline").count(), 0);
  await check("missing-results");
  await primary("Calendar");
  await visible(/Session times unavailable/);
  assert.equal(await locator(".season-dates,#course-map").count(), 0);
  assert.equal(await locator("#watch-event").inputValue(), "belgium");
  await p.getByRole("link", { name: /Full calendar/ }).click();
  await locator(".season-dates summary").first().press("Enter");
  await visible(/26 Jun · 13:30/);
  await check("calendar-sessions");
  await locator(".season-dates a").first().click();
  await visible("Race podium");
  await local("Strategy");
  await visible("Pirelli race report");
  await local("Telemetry");
  await visible("Telemetry unavailable");
  assert.equal(new URL(p.url()).hash, pathFor("austria", "telemetry"));
  await primary("Archive");
  await visible("Race centre");
  await primary("Telemetry");
  await visible("Telemetry unavailable");
  await check("telemetry");
  await primary("Track record");
  await visible("Unscored");
  await check("record");
  await primary("Archive");
  await visible("Race centre");
  await locator("aside")
    .getByRole("link", { name: "Italy", exact: true })
    .click();
  for (const id of ["italy", "austria"]) {
    const c = findCircuit(2026, id);
    if (id !== "italy") await locator("#event").selectOption(id);
    await visible(c.name);
    await visible("Official sector boundaries unavailable.");
    await check("circuit-" + id);
    const slider = locator("#lap-distance");
    await slider.press("Home");
    assert.equal(await slider.inputValue(), "0");
    const startPin = await locator("#course-pin").getAttribute("transform");
    await slider.press("ArrowRight");
    assert.equal(await slider.inputValue(), "1");
    assert.notEqual(
      await locator("#course-pin").getAttribute("transform"),
      startPin,
    );
    await slider.press("End");
    assert.equal(await slider.inputValue(), String(c.metres));
    assert.equal(await locator("#crosshair").getAttribute("x1"), "520");
    assert.equal(
      await locator("#course-pin").getAttribute("transform"),
      startPin,
    );
    await locator(".terrain-stats button").last().press("Enter");
    assert.match(
      await slider.getAttribute("aria-valuetext"),
      new RegExp(
        "elevation " + Math.round(Math.max(...c.elevation) / 10) + " m",
      ),
    );
    await locator(".locations button").nth(1).press("Space");
    assert.equal(await slider.inputValue(), String(c.marks[1].metre));
    assert.equal(await locator(".locations [aria-pressed=true]").count(), 1);
    const graph = locator("#elevation");
    if (width < 400) await graph.tap();
    else await graph.click();
    assert(Math.abs(Number(await slider.inputValue()) - c.metres / 2) < 25);
    const mark = locator("#course-map [data-stop] text").last();
    if (width < 400) await mark.tap();
    else await mark.click();
    assert.equal(await slider.inputValue(), String(c.marks[2].metre));
    assert.equal(
      await locator("#crosshair").getAttribute("x1"),
      await locator("#elevation-pin").getAttribute("cx"),
    );
    await locator("#course-map").click();
    assert.notEqual(await slider.inputValue(), String(c.marks[2].metre));
    await locator(".course-notes summary").press("Enter");
    await visible(/The organisations in charge of the Copernicus programme/);
    if (width === 390 || width === 1440) {
      const wait = p.waitForEvent("download");
      await locator("#geometry-download").click();
      const result = await wait;
      assert.equal(result.suggestedFilename(), c.layout + ".geojson");
      const saved = JSON.parse(readFileSync(await result.path(), "utf8"));
      assert.deepEqual(saved.geometry.coordinates, decode(c.line));
      assert.equal(
        saved.properties.attribution,
        "© OpenStreetMap contributors",
      );
      assert.equal(
        saved.properties.licence,
        "https://opendatacommons.org/licenses/odbl/1-0/",
      );
      assert.equal(saved.properties.asOf, c.asOf);
      assert(!("elevation" in saved.properties));
    }
    if (id === "italy") await check("circuit-notices");
  }
  await locator("#event").selectOption("belgium");
  await visible(/temporarily unavailable pending rights clarification/);
  assert.equal(
    await locator(
      "#course-map, #elevation, #lap-distance, #geometry-download, .locations, a[download]",
    ).count(),
    0,
  );
  assert.equal(await locator(".card a[href$='/circuit']").count(), 2);
  await check("circuit-hold");
  await locator("#event").selectOption("canada");
  await visible("Circuit unavailable");
  assert.equal(await locator("#lap-distance").count(), 0);
  await check("circuit-unavailable");
  await locator("#season").selectOption("2025");
  await visible(/2025 archive/i);
  assert.equal(await locator("main a[href$='/circuit']").count(), 0);
  await locator("#season").selectOption("2026");
  await visible("23 race pages");
  await locator("#search").fill("<img src=x>");
  await visible("No match.");
  assert.equal(await locator("#results img").count(), 0);
  await locator("#search").fill("great b");
  assert.equal(await locator("#results a").count(), 1);
  await locator("#search").focus();
  await press("Tab");
  await press("Enter");
  await visible("Forecast withheld");
  assert.equal(await p.evaluate(() => document.activeElement.tagName), "H1");
  await check("event");
  await locator("#event").selectOption("singapore");
  await visible(/different event/);
  await local("Replay");
  await visible("Race replay unavailable");
  assert.equal(await locator("#replay-lap").count(), 0);
  await local("Strategy");
  await visible("Race strategy unavailable");
  await local("Telemetry");
  await visible("Telemetry unavailable");
  await local("Track record");
  await visible("No verified score");
  await local("Pre-race");
  await visible("Forecast withheld");
  await locator("#event").selectOption("bahrain");
  await visible(/No original forecast/);
  await p.getByRole("link", { name: /Previous race/ }).click();
  await p.getByRole("heading", { name: "Azerbaijan", exact: true }).waitFor();
  await p.getByRole("link", { name: /Next race/ }).click();
  await visible(/No original forecast/);
  await p.getByRole("link", { name: /Choose a date/ }).click();
  await visible("Add watch day");
  assert.equal(await locator("#watch-event").inputValue(), "bahrain");
  assert.equal(new URL(p.url()).hash, calendarFor("bahrain", "pre-race"));
  assert.equal(
    await locator(".weekend-links a").first().getAttribute("href"),
    pathFor("bahrain", "pre-race"),
  );
  assert.equal(await locator(".season-dates").count(), 0);
  await locator("#watch-date").fill("2028-02-29");
  await locator("#watch button").press("Enter");
  await visible(/Added 2026/);
  await locator("#watch button").click();
  await visible("Already on your watch list.");
  assert.equal(await locator(".reminders li").count(), 1);
  await check("planner");
  const downloading = p.waitForEvent("download");
  await locator("#save-calendar").click();
  const download = await downloading;
  assert.equal(download.suggestedFilename(), "raceiq-watch-days.ics");
  const ics = readFileSync(await download.path(), "utf8");
  assert.match(ics, /DTSTART;VALUE=DATE:20280229\r\nDTEND;VALUE=DATE:20280301/);
  assert.match(ics, /2026 Bahrain/);
  await locator("#season").selectOption("2025");
  await visible(/no official dates for 2025/);
  assert.equal(await locator("#watch-event option").count(), 1);
  await locator(".reminders button").click();
  await visible("Watch day removed.");
  assert.equal(await locator("#save-calendar").isVisible(), false);
  await primary("Archive");
  await visible(/2025 archive/i);
  await check("empty");
  await locator("#season").selectOption("2012");
  await visible(/2012 archive/i);
  await p.goBack();
  await visible(/2025 archive/i);
  await p.reload();
  await visible(/2025 archive/i);
  await locator("#season").selectOption("2026");
  await visible("23 race pages");
  await p.goto(start + "#/f1/2026/16/race/pre-race");
  await visible("Choose an archive page");
  await check("unknown");
  await p.getByText("Open the 2026 archive").click();
  await visible("23 race pages");
  await p.close();
  console.log(
    "PASS",
    width,
    "px · real results, programme, circuits, search, keyboard, record, holds, calendar export, history and recovery",
  );
}
try {
  console.log("Chromium", browser.version());
  for (const widths of [
    [390, 1440],
    [320, 768],
    [1023, 1024],
  ])
    await Promise.all(widths.map(exercise));
  const p = await browser.newPage();
  await observe(p);
  for (const id of ids)
    for (const view of raceViews) {
      await p.goto(origin + "/f1_predictions/" + pathFor(id, view));
      await p.waitForFunction(
        ([id, path]) =>
          document.querySelector("#event")?.value === id &&
          document
            .querySelector(".local [aria-current]")
            ?.getAttribute("href") === path,
        [id, pathFor(id, view)],
      );
      assert.equal(await p.locator("h1").innerText(), title(id));
      assert.equal(await p.locator("nav [aria-current]").count(), 1);
      assert.deepEqual(await p.locator("#primary a").allTextContents(), [
        "Archive",
        "Calendar",
      ]);
      assert.equal(
        await p.locator("#primary a").nth(1).getAttribute("href"),
        calendarFor(id, view),
      );
      if (view === "circuit" && id === "belgium") {
        assert.match(
          await p.locator("main").innerText(),
          /temporarily unavailable pending rights clarification/,
        );
        assert.equal(
          await p
            .locator("a[download], #elevation, #geometry-download")
            .count(),
          0,
        );
      }
      assert.equal(
        await p.locator("#course-map").count(),
        view === "circuit" && findCircuit(2026, id) ? 1 : 0,
      );
      const reviewed = view === "results" && ["austria", "italy"].includes(id);
      assert.equal(await p.locator(".podium li").count(), reviewed ? 3 : 0);
      assert.equal(await p.locator("#schedule time").count(), reviewed ? 5 : 0);
      if (
        !reviewed &&
        !(view === "strategy" && ["austria", "italy"].includes(id))
      )
        assert.doesNotMatch(
          await p.locator("main").innerText(),
          /Russell|Verstappen|Antonelli|Gasly/,
        );
      assert.doesNotMatch(await p.locator("main").innerText(), /\d\s*%/);
      assert.equal(await p.locator(".rp, .driver, #strategy-plans").count(), 0);
    }
  console.log(
    "PASS",
    ids.length * raceViews.length,
    "event routes without cross-event or synthetic data leakage",
  );
  for (const path of [
    "/race/16",
    "/f1_predictions/race/16?season=2026",
    "/f1_predictions/race/23.html",
    "/f1_predictions/race/24/",
  ]) {
    const response = await p.goto(origin + path);
    assert.equal(response.status(), 404);
    await p.getByText("Open the 2026 archive").click();
    await p.locator("#search").waitFor();
  }
  await p.goto(origin + "/f1_predictions/?season=2024");
  assert.equal(await p.locator("#season").inputValue(), "2024");
  await p.goto(origin + "/f1_predictions/index.html");
  await p.getByRole("link", { name: "View results for Italy" }).click();
  await p.locator(".podium").waitFor();
  await p.reload();
  assert.equal(
    await p.locator(".podium strong").first().innerText(),
    "Kimi Antonelli",
  );
  for (const action of ["replay", "strategy"]) {
    await p.goto(origin + "/#/f1/2026/demo/" + action);
    await p.getByText("Choose an archive page").waitFor();
    assert.equal(await p.locator("[data-car],#strategy-plans").count(), 0);
  }
  await p.close();
  console.log(
    "PASS legacy recovery, query season and index.html over loopback",
  );
  if (violations.length) console.error(JSON.stringify(violations));
  assert.deepEqual(errors, []);
  assert.deepEqual(violations, []);
  console.log(
    scans,
    "axe scans passed · zero unexpected requests or unhandled browser errors",
  );
} finally {
  server.close();
  await browser.close();
}
