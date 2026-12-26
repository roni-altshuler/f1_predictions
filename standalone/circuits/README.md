# Circuit explorer data

The 2026 pilot covers three Grand Prix courses. In the archive, open **Belgium**, **Italy** or **Austria**, then **Circuit**. Select a named section, either extreme, the map or the profile. The lap slider also accepts arrow keys, Home and End. The other race pages explicitly show unavailable layouts.

| Event | Course | Lap | Turns | Surface minimum / maximum | Estimated gain | Smoothing range |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| [Belgium](https://www.fia.com/system/files/decision-document/2026_belgian_grand_prix_-_competition_visa.pdf#page=4) | Spa-Francorchamps | 7.004 km | [19](https://press.pirelli.com/pirelli-gets-ready-for-the-ultimate-drivers-track/) | 365 / 467 m | 139 m | 132–149 m |
| [Italy](https://www.fia.com/system/files/decision-document/2026_italian_grand_prix_-_competition_visa.pdf#page=4) | Monza | 5.793 km | [11](https://www.monzanet.it/en/circuit/) | 180 / 202 m | 49 m | 32–72 m |
| [Austria](https://www.fia.com/system/files/decision-document/2026_austrian_grand_prix_-_competition_visa.pdf#page=4) | Red Bull Ring | 4.326 km | [10](https://www.redbullring.com/en/events-tickets/formula-1/formula-1-circuit/) | 679 / 740 m | 79 m | 74–83 m |

All three run clockwise. The event links identify the 2026 competition visas, `6. The [FIA licensed circuit list](https://www.fia.com/sites/default/files/circuits_fia20261104.pdf) also records lap lengths. Spielberg uses the revised centreline measurement. Turn counts follow the linked sources. Only isolated course facts are used. No official maps, sector boundaries, recorded laps, timing, racing lines or telemetry are included. Numbered pins identify three OSM landmarks per course. They do not indicate sectors or turn numbers.

## Two independent data sources

### Course geometry

Map data [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [OSM extracts](osm/), derived centrelines, section names and associated OSM-derived fields of [the cache](../src/circuitCache.json) are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep attribution and the licence with copies. Respect share-alike and access obligations for public derivative databases. **Save route geometry** in each map’s source panel provides the full ordered route and selected landmarks as machine-readable GeoJSON at no cost. Project code remains under its [software licence](../LICENSE).

The [manifest](manifest.json) records the historical Overpass query, snapshot, retrieval time, relation and start IDs, exclusions and source digests. Every retained OSM element has a version and timestamp. Each extract uses the GP date at 00:00 UTC. Contributor account fields, excluded ways and their off-route nodes were omitted. Remaining records are sorted by node, way and relation, then by ID, with sorted object keys. A later OSM comparison found identical main-route coordinates at retrieval. This retrospective check is unsuitable as proof of pre-race information availability.

| Dated relation | Snapshot | Course selection |
| --- | --- | --- |
| [Spa v23](https://www.openstreetmap.org/relation/284560/history/23) | 19 July | Excludes the pit lane. No separate finish is tagged. |
| [Monza v33](https://www.openstreetmap.org/relation/284565/history/33) | 6 September | Uses the first chicane and omits the pit lane. Start and finish share a node. |
| [Spielberg v8](https://www.openstreetmap.org/relation/5309181/history/8) | 28 June | Excludes the pit lane, motorcycle chicane and long lap. The finish is distinct from the start. |

The importer follows directed ways from the mapped start, rejecting branches, crossings, gaps and unexpected lengths. Route closure means returning to that start. Distances use a local WGS84 tangent plane. Measured lengths are about 7,004, 5,798 and 4,309 m respectively. The slider scales this distance axis to the documented lap length. Pins sit at the distance midpoint of named ways. Coordinates retain the original seven decimal places without implying survey precision.

### Elevation

The [small surface grids](dem/) and derived elevation profiles have separate [Copernicus rights and mandatory notices](dem/NOTICE.md). The GeoJSON omits these fields. The 2021 GLO-30 surface model predates these GPs. It includes tree canopy, buildings, embankments and bridges. Never interpret the plotted heights as road surveys or use them for vehicle simulation.

The importer samples the centreline at roughly 25 m intervals by bilinear interpolation of four adjacent pixels. It applies a circular Gaussian smoother (40 m standard deviation, truncated at three standard deviations) and sums positive changes including the closing segment. Gain differs from maximum minus minimum. The range spans 20, 40 and 80 m smoothing settings. It measures sensitivity only. Monza is particularly sensitive to surface clutter. The chart displays rounded metres above EGM2008 and exaggerates the vertical scale independently for each circuit.

## Offline reproduction

With Node 24.22.3 in `standalone/`, run the following after the locked install.

```sh
node circuits/import.mjs
npm run circuits
npm run check
sha256sum --strict --check site.sha256
```

The first command verifies the checked-in cache without writing. The second explicitly rebuilds that cache from the local inputs. The normal build verifies it byte for byte and bundles only the compact course data and profiles. No map tiles, provider calls or external runtime assets are needed. External licence links open only when selected.

For another course, review the season, event, direction, versioned route, provenance and licences together. Add a distinct layout key and the exact season/event mapping to `manifest.json`. Pin the two separate inputs, check the exclusions and named way IDs, and independently verify the resulting path and profile. Never carry another year's geometry across a missing entry. This pilot supports simple clockwise loops without grade-separated crossings. Revisit the geometry tests before adding another topology.
