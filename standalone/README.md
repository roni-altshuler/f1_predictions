# Standalone site

Follow the [root README](../README.md) for setup. This directory is the entire build context. Only the two HTML pages in `dist/` are eligible for Pages. They are generated locally and excluded from Git.

## Inputs

- [Motion helper](src/motionGuard.ts) comes from the dedicated [RaceIQ source](https://github.com/roni-altshuler/f1_predictions/blob/f5e32c02443063a71db8e5a2b756eda9b4299449/website/src/lib/motionGuard.ts).
- [Record calculations](src/trackRecord.ts) and [calendar code](src/calendar.ts) come from the [F1 module](https://github.com/roni-altshuler/motorsportverse/tree/13ff4980693fb1178aabefde5e991ed873416477/projects/f1-predictions/website/src/lib). The record is empty. The calendar exports personal watch days only.
- The emblem is original RaceIQ artwork. The old synthetic replay and tyre examples remain in source for their tests. The application bundle excludes those modules, timing feeds and forecasts. Analytics, polling and provider calls are off. The [MIT notices](LICENSE) are embedded in both pages.
- [Circuit explorer](circuits/README.md) uses separately licensed OpenStreetMap geometry and Copernicus GLO-30 surface grids. Its [offline importer](circuits/import.mjs) checks input hashes, historical versions, loop continuity, direction, GP length and profile coverage. Official sector data is withheld. Thumbnail outlines and full maps use the same versioned centreline.
- [Weekend evidence](weekends/README.md) covers two 2026 races. The build checks the [local facts](src/weekends.json) against season and circuit identities. Calendar entries show scheduled starts. Only personal reminders enter the calendar download. The [local adapter](weekends/local.mjs) has no path into the static pages.

## Verification and release

Use Node.js 24.22.3, npm and an installed Chromium browser. Set `CHROMIUM_PATH` to the browser executable if needed. In this directory run

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
sha256sum --strict --check site.sha256
```

The suite checks lint, strict types, geospatial inputs, reproducible cache generation, source links, event chronology, driver identity, missing telemetry, static output, HTTP behaviour, keyboard journeys, responsive layouts and automated accessibility. Both HTML files include the compact circuits. Use the local server to load the app. Once loaded, it can switch courses with the network off. The per-page budget is 90,000 bytes raw and 46,000 bytes gzip. Review the rendered pages before changing the two pinned hashes in [site.sha256](site.sha256). A changed digest requires a fresh review. No LFS, legacy prebuild, race data download or training job is needed.

[CI](../.github/workflows/standalone-ci.yml) verifies PRs targeting main and pushes to main when Actions is enabled. It has no publish permission. The separate [Pages workflow](../.github/workflows/standalone-pages.yml) requires a new manual dispatch on main, explicit opt-in and the exact reviewed commit SHA. It rebuilds and checks that same revision before packaging only the verified pages. A dispatch input records operator intent. It does not establish independent approval.

Before any dispatch, review the tested main SHA, Pages environment, available quota, link coverage and a restorable prior site. The current build retains a no-index directive. Legacy numeric race URLs show a choice because their meanings changed over time. Keep the existing sites and previous artifacts available until a separately approved cutover and rollback test are complete. Never reactivate archived collectors or deployment schedules as part of a site rollback.
