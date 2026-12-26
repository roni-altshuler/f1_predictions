# Copernicus GLO-30 surface heights

These three small grids are cropped, re-encoded and rounded derivatives of the public Copernicus GLO-30 digital surface model. They retain the native sample spacing. The data have their own licence, separate from any surrounding software. This independent work has no official endorsement.

## Notices for use and redistribution

**Adapted data, Article 6(b)**

> produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

**Source, Article 6(a)**

> © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

**Liability, Article 6(c)**

> The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30

Use is subject to the [Copernicus WorldDEM-30 licence, COP-DEM-GLO-30-F](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf). Users must accept its terms. Articles 3–5 grant non-exclusive worldwide rights without time limit for free reproduction, distribution, public communication, adaptation, modification and combination. Retain the applicable source and adaptation credits and the liability notice above with distributions and public displays. Subsequent users are bound by Article 6, including the obligation to pass these conditions on to further users. Do not imply official endorsement. The data are provided as is, at the user's own risk. Article 7 addresses liability and protection against claims. Rights holders retain their intellectual property. No trademark or logo rights are granted beyond those expressly provided in the licence.

## Source and grid conventions

These small windows are from the [2021 Copernicus GLO-30 release](https://doi.org/10.5270/ESA-c5d3d65) via [AWS Open Data](https://registry.opendata.aws/copernicus-dem/). The [manifest](../manifest.json) identifies each exact source URL, object ETag, extraction time, native column/row offset, width, height and local SHA-256. Only the bounding cells required for the route are retained. No complete source tiles are stored.

Grid positions are WGS84 pixel centres. Column c has longitude west + c × dx. Row r has latitude north − r × dy. Native spacing is one arcsecond in latitude. Longitude spacing is one arcsecond for Spielberg and Monza, and 1.5 arcseconds for Spa under the [GLO-30 posting rules](https://copernicus-dem-30m.s3.amazonaws.com/readme.html). Heights above EGM2008 are rounded to 0.1 m for storage. GDAL 3.10.3 independently verified native samples and coordinates before rounding. This does not establish survey accuracy.

Keep the credits, liability disclaimer and licence obligations with any redistribution of these adapted data and the derived elevation profiles.
