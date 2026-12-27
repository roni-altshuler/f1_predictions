<img src="standalone/docs/assets/raceiq.png" width="80" height="80" alt="RaceIQ open-wheel car and telemetry curve">

# RaceIQ

Explore Grand Prix weekends, race results and circuit profiles in your browser.

**[Open RaceIQ](https://roni-altshuler.github.io/f1_predictions/)**

The live site includes the Monza and Spielberg circuit explorer. This revision adds two 2026 race summaries. There is no live timing feed or verified winner forecast.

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

- **2026 race weekends.** Select **View results** for Austria or Italy. Compare the podium, constructors, pole lap, fastest race lap and tyre decisions. Italy also compares the three drivers’ finishes with Spielberg. These two events cannot establish a trend. [Sources, checks and scope](standalone/weekends/README.md)
- **Calendar.** View ten scheduled starts. Switch between local circuit time and UTC on the results page. Personal watch dates are separate and can be downloaded as a calendar file.
- **Archive.** Search 23 existing page names, independent of the official calendar. Only the two reviewed events have results. Earlier seasons show gaps.
- **Circuit explorer.** In the 2026 archive, open **Italy** or **Austria**, then select **Circuit**. Follow a mapped lap and compare estimated surface heights. The grid includes buildings and trees. Belgium’s layout, surface profile and download are temporarily unavailable pending rights clarification. Official sector boundaries and surveyed road heights are unavailable.
- **Timing and telemetry.** Full classifications, sector splits, lap histories, race replays and telemetry remain unavailable. The local file adapter is outside the website. The archive shows only documented races and drivers in its results.
- **Predictions.** No pre-race forecasts qualify for scoring. Winner accuracy remains unscored.

A scored forecast requires a full field of probabilities, an event and model identity, independent proof of publication before the start, and a settled winner. Each eligible race counts once. A later reconstruction cannot replace the original forecast.

The [circuit methodology and sources](standalone/circuits/README.md) separate [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) geometry under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) from [Copernicus GLO-30 terrain estimates and notices](standalone/circuits/dem/NOTICE.md).

## Project scope

The [standalone app](standalone/) uses RaceIQ’s calendar and track-record code. The older [website](website/), [Python sources](src/) and [model card](MODEL_CARD.md) remain for historical reference. Their data and publishing jobs are outside the standalone build. The [legacy workflows](archive/workflows/) are preserved as inactive files.

Created by Roni Altshuler with credit to [mar-antaya’s original framework](https://github.com/mar-antaya/2025_f1_predictions). See the [source licence](LICENSE) and [standalone notices](standalone/LICENSE). Third-party data and media remain subject to their owners’ terms. This independent project is unaffiliated with Formula 1, the FIA or any team.
