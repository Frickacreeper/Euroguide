# Euro-Guide

A phone-friendly map of sights and hiking trails in Germany, France and Switzerland. Saved places and notes stay in your browser.

- Run on a computer: `npm start`, then open http://127.0.0.1:8080
- Test: `npm test`
- Refresh the data: delete `.cache/`, then run `npm run data -- de`, then the same with `fr` and `ch`. The free servers are often busy; run it again to resume. Trail routes already in `data/routes/` are kept; delete them first to refresh those too.
- Trails shown by default have their own Wikipedia article and are 25 km or shorter. All others appear under Show all.

## Credits

- Places, trails and borders: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The files in `data/` are derived from OpenStreetMap and available under the [ODbL](https://opendatacommons.org/licenses/odbl/).
- Names and links: [Wikidata](https://www.wikidata.org) (CC0). Descriptions and photos load from Wikipedia.
- Map: [MapLibre](https://maplibre.org) (BSD-3-Clause, see `vendor/`), [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org).
- Area search: [Nominatim](https://nominatim.org).
- Directions: [FOSSGIS routing service](https://routing.openstreetmap.de/about.html), which receives the start and destination.
