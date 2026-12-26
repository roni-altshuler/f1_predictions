# Two 2026 race weekends

This is an offline editorial sample of completed races at the two mapped circuits. The review build opens with these two race weekends. The other archive keys are page names and do not establish an official calendar.

## Audit before updating

The legacy tree still matches the pre-migration source for `website/public/data` and `data`. Its calendar lists 22 events and marks results through round 7 in June. The separately reviewed October export from the former monorepo used 23 entries, missing or mismatched forecasts and a shared export timestamp. Neither provides an audited publication trail. None of those records, models, timing files or feeds enters this sample.

Use only isolated, independently checked historical facts. The source ledger contains URLs and release times where the publisher provides them. A missing publication time is unknown. The review timestamp cannot prove publication before a race. Editorial references confer no right to extract their databases. Do not copy the articles, images, tables or session feeds. Recheck permissions before publication or expansion.

## Keys and units

Keep series, season, event and session together. Round is a display attribute because calendars change. Each meeting has an explicit versioned layout, venue time zone and weekend-specific driver to constructor assignments. Use stable namespaced identifiers independent of car numbers and abbreviations. Future or incomplete weekends need a separate schedule-only record type. Never project a previous season or a result into a forecast.

Session times are venue programme starts converted to UTC. Actual starts are unknown. Display uses the venue’s IANA time zone. Lap durations are integer milliseconds. Lap numbering starts at one. The two recorded best laps per event are isolated historical highlights. They do not establish sector times, session clock alignment, telemetry or a replay. No training, standings, verified forecasts or scoring.

## Source ledger

The [versioned facts](../src/weekends.json) include source links, review date and publication times. The two programmes use Central European Summer Time, two hours ahead of UTC on these dates. Pirelli labels times in Europe/Amsterdam. Timestamps on the reports and Wikipedia edits have minute precision. The venue and team pages have no confirmed publication timestamp here.

| Evidence | 26–28 June, Spielberg | 4–6 September, Monza |
| --- | --- | --- |
| Five scheduled sessions at each venue | [Red Bull Ring programme](https://www.redbullring.com/en/events-tickets/formula-1/formula-1-program/) | [Monza visitor guide](https://www.monzanet.it/en/gp-spectator-information/) |
| Pole lap and constructor | [Pirelli, 27 June](https://press.pirelli.com/george-russell-on-pole-at-spielberg/) | [Pirelli, 5 September](https://press.pirelli.com/pierre-gasly-flies-on-the-soft-tyre-to-seize-pole-at-monza/) |
| Podium and tyre decisions | [Pirelli, 28 June](https://press.pirelli.com/george-russell-wins-in-austria-as-verstappen-celebrates-second-place-at-the-red-bull-ring/) | [Pirelli, 6 September](https://press.pirelli.com/italian-triumph-for-kimi-in-the-pirelli-grand-prix-at-monza/) |
| Personal bests and winner’s lap count | [Mercedes, Austria](https://www.mercedesamgf1.com/reports/race-report-victory-in-spielberg) | [Mercedes, Italy](https://www.mercedesamgf1.com/reports/race-report-brilliant-1-2-at-monza) |
| Secondary check for round, overall fastest lap and lap number | [Wikipedia contributors, revision 1390669588](https://en.wikipedia.org/w/index.php?title=2026_Austrian_Grand_Prix&oldid=1390669588) | [Wikipedia contributors, revision 1387348366](https://en.wikipedia.org/w/index.php?title=2026_Italian_Grand_Prix&oldid=1387348366) |

Wikipedia contributors publish text under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). RaceIQ records individual facts in its own schema and wording. No article text or timing table is bundled. These sources may overlap. The team’s personal best alone would not establish an overall fastest lap.

The comparison joins drivers by ID across two selected podiums in the same season. It only looks back in time, skipping absent drivers without imputing an exact finishing place. Antonelli went from third in round 8 to first in round 13. Russell went from first to second and Verstappen from second to third. The sample omits rounds 9–12. It cannot estimate form, performance at the next race or a causal effect of tyres.

## Data rights and further coverage

- [FastF1](https://github.com/theOehrly/Fast-F1/blob/b43e7b32d80ffdeac14ecdaeb03a9a288a91d44d/docs/data_reference/index.rst) exposes sessions, results, timing and car channels. The [MIT licence](https://github.com/theOehrly/Fast-F1/blob/main/LICENSE) applies to software. [Provider mixing and corrections](https://github.com/theOehrly/Fast-F1/discussions/634) require field-level provenance. The [F1 site terms](https://www.formula1.com/en/information/legal-notices.7egvZU48hzrypubGBNcQKt) and [guidelines](https://www.formula1.com/en/information/guidelines.4EOKE9RRqevL4niTK9kWyt) do not establish a general permission to republish timing feeds.
- [Jolpica API terms](https://github.com/jolpica/jolpica-f1/blob/main/TERMS.md) specify [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). [Lap results](https://github.com/jolpica/jolpica-f1/blob/main/docs/endpoints/laps.md) are distinct from sampled telemetry. Confirm upstream rights, noncommercial scope, attribution, change notices and share-alike before using a response.
- [OpenF1](https://openf1.org/) describes noncommercial use and disclaims ownership of underlying F1 data. Its [documentation](https://openf1.org/docs/) distinguishes free history from 2023 onward from paid real-time access. No provider traffic is required for this project.
- [F1DB](https://github.com/f1db/f1db/blob/42db9a8208a78c735d0b6fcc8e9f5f80f99a9f21/LICENSE) offers CC BY 4.0 for rights it holds. The [maintainer’s sources](https://github.com/f1db/f1db/issues/94#issuecomment-3598514953) and [retrospective corrections](https://github.com/f1db/f1db/releases/tag/v2026.13.0) make provenance and revision timing important. [Wikidata structured data](https://www.wikidata.org/wiki/Wikidata:Licensing) is CC0. The [Austrian revision](https://www.wikidata.org/w/index.php?title=Q117168664&oldid=2463412956) retains an earlier round number. Neither it nor the [Italian revision](https://www.wikidata.org/w/index.php?title=Q134821695&oldid=2540320296) supplies a complete verified classification.

These candidate feeds and databases were excluded. A further timing pilot needs documented permission for the intended handling and publication, identity mapping, an immutable source revision, units, timing origin and correction history. No provider calls, polling, subscription, new data jobs or training are part of the build.

## Offline adapter

[normalizeFastF1](local.mjs) is an in-memory interface for a separately authorized export. It has no file, network, SDK or site integration. In a local Node module with reviewed metadata and normalized rows, call

```js
import { normalizeFastF1 } from "./weekends/local.mjs";
const checked = normalizeFastF1(meta, records);
```

Supply one driver and session. Metadata includes year, event, session, driver number as a string, provenance, rightsReviewed, sessionStart, sessionEnd and cutoff. A caller’s review flag cannot create permission. Each row repeats year, event, session and DriverNumber. Date and availableAt must be explicit ISO UTC, increasing by sample time, with availability at or before cutoff. Supply the availability of the last input used for interpolation. Do not substitute an observation time for a missing availability receipt.

Use Source values car, interpolation, missing or lap. Car fields are Speed in km/h, nGear, Throttle in percent, boolean Brake and RPM. Throttle 104 becomes unknown. Completed lap rows use LapNumber, LapTime and Sector1Time through Sector3Time converted to integer milliseconds. Preserve missing fields as null. A gap greater than one second between observed car samples is flagged. Do not mistake this threshold for a guaranteed sampling rate. Sector durations cannot establish sector coordinates.

Run `npm run check` from the standalone directory. The [adapter tests](../tests/local.test.mjs) use schema sentinels only. [Weekend tests](../tests/weekends.test.mjs) verify the two real records, time zones, source controls and isolation from pre-race scoring. The build emits two offline pages with no external data requests.
