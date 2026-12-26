<img src="standalone/docs/assets/raceiq.png" width="80" height="80" alt="RaceIQ open-wheel car and telemetry curve">

# RaceIQ

Explore Grand Prix circuits, plan a watch day and compare pit strategies in your browser.

**[Open RaceIQ](https://f1-predictions-rust.vercel.app/)**

The standalone site is live. Once loaded, it works offline. There is no live timing feed or verified winner forecast.

[Run locally](#run-locally) · [Explore the app](#explore-the-app) · [Source and release checks](standalone/README.md)

## Run locally

Use Node.js 24.22.3 and npm. From the repository root, run

```sh
cd standalone
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm start
```

Open `http://127.0.0.1:4173/f1_predictions/` on this computer. The local server listens on loopback. Stop it with Ctrl+C. For the full checks, run `npm run check` in `standalone` with Chromium installed. Set `CHROMIUM_PATH` if needed.

## Explore the app

- **Archive and calendar.** Search 23 existing race-page names in the 2026 directory. Prior seasons show gaps. Choose your own watch dates and import the downloaded calendar file. The calendar includes no official schedule or results.
- **Circuit explorer.** In the 2026 archive, open **Italy** or **Austria**, then select **Circuit**. Follow a mapped lap and compare estimated surface heights. The grid includes buildings and trees. Belgium’s layout, surface profile and download are temporarily unavailable pending rights clarification. Official sector boundaries and surveyed road heights are unavailable.
- **Replay lab.** Follow three fictional cars through eight laps on an invented circuit. Play, pause or scrub to lap 3 for a stop and lap 5 for a caution.
- **Strategy lab.** Adjust tyre wear and pit loss over 60 fictional laps. At 0.08 seconds of added wear per lap, a 24-second stop makes the one-stop and two-stop examples tie. The model assumes equal stints and leaves out traffic, fuel load and weather.
- **Probabilities and telemetry.** No verified pre-race forecasts or licensed telemetry are bundled. Driver identification is off. Winner accuracy remains unscored.

A scored forecast requires a full field of probabilities, an event and model identity, independent proof of publication before the start, and a settled winner. Each eligible race counts once. A later reconstruction cannot replace the original forecast.

The [circuit methodology and sources](standalone/circuits/README.md) separate [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) geometry under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) from [Copernicus GLO-30 terrain estimates and notices](standalone/circuits/dem/NOTICE.md).

## Project scope

The [standalone app](standalone/) uses RaceIQ’s calendar, reduced-motion and track-record code. The older [website](website/), [Python sources](src/) and [model card](MODEL_CARD.md) remain for historical reference. Their data and publishing jobs are outside the standalone build. The [legacy workflows](archive/workflows/) are preserved as inactive files.

Created by Roni Altshuler with credit to [mar-antaya’s original framework](https://github.com/mar-antaya/2025_f1_predictions). See the [source licence](LICENSE) and [standalone notices](standalone/LICENSE). Third-party data and media remain subject to their owners’ terms. This independent project is unaffiliated with Formula 1, the FIA or any team.
