---
title: Licences and credits
desc: The licence of the museum's own text, data and code, and the licence and credit of every collection it draws on.
---

## The museum's own work

| What | Licence |
|---|---|
| Text written for the museum | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Records (the data): the museum's own work | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Records made from a source that asks for credit | The licence of that source; see below |
| Source code | [MIT](https://opensource.org/license/mit) |

<!-- verify-at-launch: the licence file of the repository (LICENSE.md) names the MIT License for the folder scripts/ only; it must name the code of the site (site/, tools/, workers/) too -->

A record names every source that it is made from. Where a source is a dataset that asks for credit, the record keeps that duty: if you reuse it, credit that source. The page [Download the data](/about/data/) names the terms of each data file and the sources to credit.

- A record that is made from OpenStreetMap data stands in a data file of its own, under the Open Database License (ODbL 1.0). © OpenStreetMap contributors. The page of such a record says so.
- The descriptions and the summaries of records kept by islam.museum (the fields `desc` and `x.summary`) are text of islam.museum, under CC BY-SA 4.0.

<!-- verify-at-launch: name here the datasets that the place records and the other records are made from, each with its licence, as the sister museum's page does; say whether any record takes a name or a position from OpenStreetMap -->

## Maps

The museum draws the lands as a tile map: one square for each land, set roughly where the land lies. The tile map is the museum's own drawing. It draws no coast and no boundary.

The small map on the page of a place shows where the place lies on the ground. It is one drawing for the whole museum, and it has three layers:

- The land and the rivers are from [Natural Earth](https://www.naturalearthdata.com/), at the scale of 1:10 million. Natural Earth is in the public domain. The museum joined the land of the map into one shape, so the drawing has no line inside the land.
- The high ground (above 500, 1,000, 2,000 and 3,000 metres) is worked out from the Copernicus DEM GLO-30, a model of the heights of the ground. The museum took the mean height of each minute of arc, about 1.9 kilometres, so a narrow summit is lower on the map than on the ground. The licence of this model stands below, under "The heights".
- The mark of the place is the position that the record of the place gives, with its source.

The small map and the atlas draw no boundary line. A map of the museum that draws one names the source and the date of the line beside it.

### The atlas

The atlas of the museum, in the hall [Land](/land/), shows the places and the monuments on one map that the visitor can move and bring closer. It lies on a picture of the land that the museum drew from two sources:

- The shading of the hills is worked out from the Copernicus DEM GLO-30, under the licence that stands below, under "The heights".
- The kinds of ground and the water, with the coast, are from ESA WorldCover 2021, a map of the land cover at 10 metres, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The museum joined its classes into six and coloured them. The credit of the source: © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium.

The rivers of the atlas are a layer of their own, from [Natural Earth](https://www.naturalearthdata.com/) at the scale of 1:10 million. Its licence says: "All versions of Natural Earth raster + vector map data found on this website are in the public domain." It asks for no credit and offers this one: Made with Natural Earth. The atlas shows some of the great rivers, not all: the source has the Moulouya, the Oum Er-Rbia, the Sebou and the Sous. It does not have the Draa, the Tensift, the Ziz, the Bou Regreg and the Loukkos. Seen from near, a line can lie some way beside the water.

The atlas is shown with two open programs, which the museum serves itself, each with the text of its licence:

- [Leaflet](https://leafletjs.com/), under the BSD 2-Clause License ([the text](/assets/vendor/leaflet.LICENSE.txt)).
- [PMTiles](https://github.com/protomaps/PMTiles), under the BSD 3-Clause License ([the text](/assets/vendor/pmtiles.LICENSE.txt)). Its script holds a third program, fflate, under the MIT License; that text is in the same file.

### The heights

The hills of the atlas and the high ground of the small map are worked out from the height model Copernicus DEM GLO-30. The model has a [licence of its own](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf). The use is free of charge, and the licence sets these duties:

- The credit, in the words of the licence: produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
- The notice, in the words of the licence: The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.
- Whoever passes on the heights, also in a changed form such as the pictures of these maps, passes on the same duties.

The museum is not part of the Copernicus programme. Neither the programme nor the provider of the model has endorsed the museum.

<!-- verify-at-launch: map credits; if the launch build shows any other map layer (more rivers, a boundary), name the source, the licence and the credit of each layer here -->

## Pictures

Each picture keeps the licence and the credit of its source. Both are named in the caption of the picture, with a link to the original at its holder or to the picture file at its source. The museum copies a picture only when its licence allows reuse. A drawing that an AI model made for the museum says so in its caption.

<!-- verify-at-launch: every picture of the launch build has its licence, its credit and its source link in the caption; name the collections that the pictures come from if the table below does not -->

## Collections and datasets

{{sources-table}}

The books, articles and web pages that single texts cite stand in [the Library](/library/). The museum links to {{n:web-pages}} web pages as sources, and copies nothing from them.

## Typefaces

The museum uses these typefaces: Source Serif 4 and Source Sans 3 for Latin letters, Noto Naskh Arabic for Arabic, Noto Sans Tifinagh for Tifinagh, and Noto Serif Hebrew for Hebrew. All are open, under the [SIL Open Font License 1.1](https://openfontlicense.org/). The licence text of each typeface is in the repository, in the folder [site/fonts/text]({{repo}}/tree/main/site/fonts/text). The museum serves the typeface files itself. Until a typeface file is loaded, or where one is not present, the page uses a typeface of your device.

## Records of islam.museum

Records about the Islamic era that are kept by [islam.museum](https://islam.museum/) are copied, and link back to their pages there. [How it was made](/about/method/) says how the museum uses them.

## Takedown

If you hold rights in something shown here and think it should not be here, see [Report an error or ask for a takedown](/about/report/).
