# Euro-Guide

A free map for finding castles, museums, lakes, viewpoints and day hikes in **Germany, France, Switzerland, Austria and Spain**. It works on phones and computers, with no ads and no sign-up; only swapping postcards needs a name.

### [Open Euro-Guide](https://frickacreeper.github.io/Euroguide/)

![Four screens of Euro-Guide: places near the Louvre, Neuschwanstein Castle, the Walenpfad hiking trail, and directions to the Eiffel Tower](docs/screenshots.jpg)

## What you can do

- **See what's nearby.** Tap **Near me**, or tap anywhere on the map, to list places within 25 km.
- **Choose your countries.** Tap **All countries** and tick the ones you want; the rest turn grey.
- **Choose what to show:** castles, museums, churches, lakes, viewpoints, landmarks or trails.
- **Search for a place, town or country.** Press Enter to outline a town or country on the map and list the sights inside it.
- **Read about a place,** with a photo and description from Wikipedia, and opening hours where they are known.
- **Find day hikes** with their route drawn on the map.
- **Get directions** for walking, cycling or driving, with written steps.
- **Fill your album.** Save places and add your own notes. When you've been somewhere, its stamp gets a postmark with the town and date.
- **Take a picture at a place** and write on the back of the postcard. Your picture becomes the place's stamp, and all your postcards are together in the **Mailbox**.
- **Swap postcards with friends.** Scan each other's QR code in **Mailbox → Friends**. Every postcard you send goes to all your friends, and they can stamp a reply. Each place takes one postcard every 30 days.
- **Look back on your year in stamps,** as a whole or month by month: places, countries, trail kilometres and a map that fills in.

About 45,000 well-known places are shown at first, including day hikes of up to 25 km. Turn on **Show all** for about 198,000 more, including long-distance trails.

## Put it on your phone

1. Open the [Euro-Guide link](https://frickacreeper.github.io/Euroguide/) on your phone.
2. **Android (Chrome):** open the menu (⋮) and choose **Add to Home screen** or **Install app**.
   **iPhone (Safari):** tap **Share**, then **Add to Home Screen**. From then on, open it from the Home Screen: that app keeps its own saved places, separate from Safari.
3. Open it once while you are online, so it can store the places on your phone.

Updates arrive by themselves. A new version appears the second time you open the app.

## Without internet

Place lists, search and your saved places still work, and saved places keep their description, photo and trail route. The map itself, town search, directions and places you haven't opened need a connection.

## Your data

- Saved places, notes and pictures stay in your browser. **Clearing your browser data deletes them,** so save a backup file now and then with the export button (↑) on the **Album** page. Pictures are made smaller, and hidden details such as the exact position are removed.
- Postcards you send are stored in the Supabase project of [the friends' mailbox](#the-friends-mailbox), where only you and the friends you sent them to can open them in the app. Whoever runs the project can see everything in it. The backup file also holds your personal code, so keep it to yourself.
- Your location is used only after you tap **Near me** or **Directions** and allow it.
- Some features use outside services. Directions send your start and destination to the FOSSGIS routing service, which logs requests. Town search sends the text you search for to Nominatim, and marking a place as visited or taking a picture there asks it which town the place is in. The map, photos and descriptions load from OpenFreeMap and Wikipedia, and routes of lesser-known trails from Overpass.

## Good to know

- Opening hours, trails and routes come from public data and can be wrong or out of date. Check official sources before you travel, especially in the mountains.
- Directions don't include live traffic, trains or buses, and don't follow you as you move. Every route has an **Open in Google Maps** button for that.
- Some descriptions are only available in German, French, Italian, Spanish or Catalan.

## The friends' mailbox

Postcards travel through a small server, which is free at [Supabase](https://supabase.com). To run your own copy of the app, set up your own server. Without one (empty values in `config.js`), the app hides everything about friends.

1. Make a free account and a new project on [supabase.com](https://supabase.com). Choose a region in Europe.
2. Open **SQL Editor**, paste all of [`server/setup.sql`](server/setup.sql), and press **Run**.
3. Copy the project's address (`https://….supabase.co`) and its **publishable** key into [`config.js`](config.js). Never use the secret key there: this file is public.
4. For notifications (optional): open **Edge Functions**, make a function named `notify`, paste all of [`server/notify.js`](server/notify.js), and switch **Verify JWT** off. After the first postcard is sent, the Mailbox offers to switch them on. On an iPhone this needs iOS 16.4 or later and the app on the Home Screen.

A place takes one postcard every 30 days, and the free project has room for roughly 2,500 postcards.

## For developers

Plain HTML, CSS and JavaScript, with no build step and nothing to install. You need [Node.js](https://nodejs.org) for the tests and data, and [Python](https://www.python.org) for the local server.

```sh
git clone https://github.com/Frickacreeper/Euroguide.git
cd Euroguide
npm start   # then open http://127.0.0.1:8080
npm test
```

| File | What it does |
|---|---|
| `app.js` | The app: map, lists, search, saved places and directions |
| `lib.js` | Small helpers, tested in `lib.test.js` |
| `mail.js` | Pictures, postcards and the connection to the friends' mailbox |
| `config.js` | Address of the friends' mailbox |
| `server/` | The mailbox: database rules and the notification function |
| `sw.js` | Offline use and notifications |
| `scripts/fetch-data.js` | Builds the place lists and trail routes in `data/` |
| `scripts/fetch-outlines.js` | Builds the country shapes used to grey out countries |

**Refresh the data:** delete `.cache/`, then run `npm run data -- de`, and the same with `fr`, `ch`, `at` and `es`. The free servers are often busy; run it again to resume. Routes already in `data/routes/` are kept, so delete them first to refresh those too.

**Add a country:** add it to `COUNTRIES` in `scripts/fetch-data.js` and run the script with its code. Then add it to `COUNTRIES` in `app.js` and to the file list in `sw.js`, and update the start view, search area and wording.

## Credits

- **Places, trails and borders:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The files in `data/` are derived from OpenStreetMap and available under the [ODbL](https://opendatacommons.org/licenses/odbl/).
- **Names and links:** [Wikidata](https://www.wikidata.org) (CC0).
- **Descriptions and photos:** [Wikipedia](https://www.wikipedia.org) and [Wikimedia Commons](https://commons.wikimedia.org), under their own licences. Photos in the screenshots:
  - [Neuschwanstein Castle](https://commons.wikimedia.org/wiki/File:Schloss_Neuschwanstein_\(45_mm\).jpg) by AuHaidhausen, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0)
  - [Louvre Pyramid](https://en.wikipedia.org/wiki/File:Louvre_Pyramid.jpg) by Hteink.min, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
  - [Louvre](https://commons.wikimedia.org/wiki/File:Louvre_Museum_Wikimedia_Commons.jpg) by Benh Lieu Song, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
  - [Fondation Cartier](https://en.wikipedia.org/wiki/File:Fondation_Cartier_pour_l%27Art_Contemporain.jpg) by Rui Ornelas, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)
- **Map:** [MapLibre](https://maplibre.org) (BSD-3-Clause, see `vendor/`), [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org).
- **QR codes:** [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) and [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0), licences in `vendor/`.
- **Typeface:** [Jost](https://indestructibletype.com/Jost.html), under the SIL Open Font License.
- **Country shapes:** [Natural Earth](https://www.naturalearthdata.com) (public domain).
- **Town search:** [Nominatim](https://nominatim.org).
- **Directions:** [FOSSGIS routing service](https://routing.openstreetmap.de/about.html).
