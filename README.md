# Nepal Energy Atlas

Nepal Energy Atlas is an interactive terrain map of energy projects and a dashboard for Nepal’s electricity generation, imports, and exports. Project details and national figures link to their original sources.

- [Hosted preview](https://nepal-hydro-atlas.mixedwand.chatgpt.site/) · owner access
- [Report a data correction or propose an improvement](https://github.com/SuwajAryal/nepal-energy-atlas/issues)

![Nepal Energy Atlas with terrain, project markers, and the searchable directory](docs/previews/atlas.jpg)

*The included project snapshot displayed in the local atlas.*

## Run locally

Open [dist/index.html](dist/index.html) in a browser, or serve the static files from the repository root.

```sh
python -m http.server 8765 --directory dist
```

Open [localhost:8765](http://localhost:8765). The map, fonts, and data snapshots are included. The map toolbar opens Google Maps at the current center and nearest zoom level. A project card links to its approximate location.

Use **Fit results on map** to frame the current filters. A project card’s permalink opens that record directly. In **Generation & trade**, select a bar group for exact figures or download the current view as CSV with the source URL on each row.

## Project records

Select a numbered group on the Nepal overview to fit its projects on the map. The directory and map filters then apply within that group. Select a smaller group to narrow the view again. **Previous group** returns to the parent group at its earlier map position. Projects that still share a marker can be opened from its member list. **Back to Nepal** restores the national map and keeps your source, status and search filters.

Use the directory to sort projects by capacity or name, combine search with energy-source and status filters, or show only projects with map locations. Clearing filters keeps your chosen sort order. Capacity sorting uses the cited project capacity, not electricity generation.

As you zoom, numbered groups separate into individual project pins. Pins that separate from a group receive a brief amber outline, with a text explanation (including a reduced-motion alternative). Close-up views show project names where labels fit; hovering or focusing an individual pin reveals its name, capacity and status. The area summary counts projects whose coordinates fall inside the map frame, including those underneath controls. It shows a Nepal locator and locations taken from the existing project records. Enable **List only this map area** to make the directory follow panning and zooming. These are views of the same sourced snapshot; zooming does not load new project records. Changing directory sort order does not change the map's groups.

[Hydropower data](dist/projects.js) contains the 15 November 2026 snapshot for plants and construction licences over 1 MW. [Other energy projects](dist/other-projects.js) covers solar, bagasse cogeneration, and selected wind–solar and thermal records. A map marker uses the midpoint of the coordinate range provided by the source. The project card shows this approximation and identifies the register and numeric licence where available. Records without usable coordinates appear in the directory. Construction licence status reflects the regulator’s record. Where available, Investment Board Nepal's reported construction stage is cited separately.

- [DoED · Operating hydropower plants over 1 MW](https://doed.gov.np/pages/powerplantsmorethan1/)
- [DoED · Hydropower construction licences over 1 MW](https://doed.gov.np/pages/clhydromorethan1/)
- [DoED · Solar power plants](https://doed.gov.np/pages/powerplantssolar/) and [solar construction licences](https://doed.gov.np/pages/clsolar/)
- [DoED · Cogeneration plants](https://doed.gov.np/pages/powerplantscogeneration/)
- [AEPC · Wind energy and hybrid projects](https://www.aepc.gov.np/pages/wind-energy) and [ADB · Chisapani wind–solar project](https://www.adb.org/news/nepals-largest-wind-solar-hybrid-power-system-switched-connect-small-village-world)
- [Investment Board Nepal · Project status summary (PDF)](https://giwmscdnone.gov.np/media/pdf_upload/%E0%A4%AA%E0%A4%B0%E0%A4%BF%E0%A4%AF%E0%A5%8B%E0%A4%9C%E0%A4%A8%E0%A4%BE%E0%A4%B9%E0%A4%B0%E0%A5%81%E0%A4%95%E0%A5%8B%20%E0%A4%B5%E0%A4%BF%E0%A4%B5%E0%A4%B0%E0%A4%A3%20pdf_24mtewu.pdf)

## Proposed and upcoming projects

The separate pipeline section lists selected hydro and solar proposals with field-level primary-source links, reported stages, and expected annual generation where a source publishes it. Use its energy-source buttons to compare hydro or solar proposals. [Evidence and source discrepancies](docs/proposed-project-sources.md) records the study dates, scenarios and missing estimates. Proposals are excluded from national production totals and from the mapped registry counts.

The map has direct Hydro, Solar and other source buttons. Selecting one shows only that technology in both the markers and directory, while keeping the existing search and status filters. The directory’s energy-source selector stays synchronized with these buttons.

## National energy figures

[National dashboard data](dist/energy.js) covers annual electricity generation, monthly dispatch balance, cross-border trade, and installed capacity. The annual and monthly figures use separate Nepal Electricity Authority reporting tables. Seasonal figures group complete Nepali reporting months by their Gregorian start month. The wider national energy balance is reported in petajoules.

- [Nepal Electricity Authority · Annual report FY 2025/26](https://www.nea.org.np/en/detail/annual-report-20252026)
- [Department of Hydrology and Meteorology · Seasonal weather definitions](https://dhm.gov.np/uploads/dhm/climateService/1777360855_cde386661a4216e39437.pdf)
- [Water and Energy Commission Secretariat · Energy Sector Synopsis Report, FY 2022/23 (PDF)](https://wecs.gov.np/source/ESR_2024.pdf)

## Map and asset credits

[The terrain script](scripts/build-terrain.py) regenerates the relief image and country geometry. It requires Python, NumPy, Pillow, curl, and internet access. Run `python scripts/build-terrain.py` from the repository root.

- [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) supplies elevation data.
- [geoBoundaries / Open Data Nepal · Nepal ADM0](https://www.geoboundaries.org/api/current/gbOpen/NPL/ADM0/) supplies the 2019 boundary geometry, simplified and styled under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- The bundled fonts include their own license files for [DM Sans](dist/dm-sans-OFL.txt) and [Instrument Serif](dist/instrument-serif-OFL.txt).
