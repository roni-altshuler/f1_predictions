import { resolve } from "node:path";
import { readFileSync, mkdirSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { build, transform } from "esbuild";

import { cache } from "./circuits/import.mjs";
cache();
const sha = (s, encoding = "hex") =>
  createHash("sha256").update(s).digest(encoding);
const files = [
  "app",
  "circuit",
  "geometry",
  "model",
  "planner",
  "calendar",
  "motionGuard",
  "trackRecord",
  "replay",
  "strategy",
].map((n) => "src/" + n + ".ts");
files.push("src/circuitCache.json");
const css = ["src/style.css", "src/replay.css", "src/circuit.css"];
const read = (p) => readFileSync(p, "utf8");
const approved = [...files, ...css].sort();
if (
  JSON.stringify(
    readdirSync("src")
      .map((n) => "src/" + n)
      .sort(),
  ) !== JSON.stringify(approved)
)
  throw Error("Unreviewed source or data file");
const logo = readFileSync("docs/assets/raceiq.png");
if (
  sha(logo) !==
  "d4d32fdc886b9de87749b72f2e182596d1d6461659798f9b1db3d995b8d178cb"
)
  throw Error("Unexpected emblem");
const compiled = await build({
  entryPoints: ["src/app.ts"],
  bundle: true,
  write: false,
  metafile: true,
  platform: "browser",
  target: "es2022",
  minify: true,
  legalComments: "none",
  plugins: [
    {
      name: "only-local-ui",
      setup(b) {
        b.onLoad({ filter: /.*/ }, ({ path }) => {
          if (!files.some((n) => path === resolve(n)))
            throw Error("Blocked import outside the standalone app");
        });
      },
    },
  ],
});
if (Object.keys(compiled.metafile.inputs).length !== files.length)
  throw Error("Unexpected module graph");
const js = compiled.outputFiles[0].text;
const style = (
  await transform(css.map(read).join("\n"), {
    loader: "css",
    target: "es2022",
    minify: true,
  })
).code;
if (
  /<\/script|\b(?:fetch|WebSocket|EventSource|XMLHttpRequest|sendBeacon)\b/i.test(
    js,
  ) ||
  /<\/style|@import|url\(/i.test(style)
)
  throw Error("Unexpected external dependency");
const license = read("LICENSE");
if (license.includes("--")) throw Error("Unexpected notice delimiter");
const html = `<!doctype html>
<!--
${license}
RaceIQ credits mar-antaya for the original framework.
-->
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${sha(js, "base64")}'; style-src 'sha256-${sha(style, "base64")}'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#252423">
<meta name="description" content="Explore Grand Prix layouts and elevation, plan watch days and try a fictional lap replay and tyre strategy example. No live timing or verified predictions.">
<title>RaceIQ | Race centre</title><link rel="icon" href="data:,">
<style>${style}</style></head>
<body><a class="skip" href="#content">Skip to content</a>
<header><div class="frame brandbar"><a class="brand" href="#/f1/2026/history"><img width="44" height="44" alt="" src="data:image/png;base64,${logo.toString("base64")}">Race<span>IQ</span></a><span class="category">Formula 1</span><span class="tag">Offline edition</span></div></header>
<nav id="primary" class="frame" aria-label="Main"></nav>
<main id="content" class="frame" tabindex="-1"><noscript>RaceIQ needs JavaScript to display the archive. This edition is offline and includes no race results or forecasts.</noscript></main>
<footer class="frame">Independent project by Roni Altshuler. Unaffiliated with Formula 1, the FIA or any team. <span>Live timing off</span></footer>
<script>${js}</script></body></html>\n`;
mkdirSync("dist", { recursive: true });
const outputs = {
  "index.html": html,
  "404.html": html.replace("<body>", '<body data-recovery="true">'),
};
if (readdirSync("dist").some((n) => !Object.hasOwn(outputs, n)))
  throw Error("Unexpected output in dist");
for (const [file, body] of Object.entries(outputs)) {
  const bytes = Buffer.byteLength(body);
  const gzip = gzipSync(body, { level: 9 }).length;
  if (bytes > 90000 || gzip > 46000) throw Error("Page exceeds budget");
  writeFileSync("dist/" + file, body);
  console.log(file, bytes, "bytes", gzip, "gzip bytes", sha(body));
}
