# Wishpost

Find castles, museums, lakes, viewpoints and day hikes in **Germany, France, Switzerland, Austria and Spain**. Every place is a postage stamp, and every visit can become a postcard to your friends.

Free, for phones and computers, with no ads and no sign-up. Only swapping postcards needs a name.

### [Open Wishpost](https://frickacreeper.github.io/Wishpost/)

![Four screens of Wishpost: the map of Europe, Eltz Castle, the Walenpfad hiking trail, and directions to the Eiffel Tower](docs/explore.jpg)

## Find places

- **See what's nearby.** Tap **Near me**, or tap anywhere on the map, to list places within 25 km.
- **Choose what to show:** castles, museums, churches, lakes, viewpoints, landmarks or trails, in all countries or only the ones you tick.
- **Search for a place, town or country.** Press Enter to outline a town or country on the map and list the sights inside it.
- **Read about a place,** with a photo and description from Wikipedia, and opening hours where they are known.
- **Find day hikes** with their route drawn on the map.
- **Get directions** for walking, cycling or driving, with written steps.

About 45,000 well-known places are shown at first, including day hikes of up to 25 km. Turn on **Show all** for about 198,000 more, including long-distance trails.

## Collect stamps and send postcards

![Four more screens: writing a postcard from Eltz Castle, the mailbox, a friend's postcard from Königssee, and a year in stamps](docs/postcards.jpg)

- **Fill your album.** Save places and add your own notes. When you've been somewhere, its stamp gets a postmark with the town and date.
- **Take a picture** and write on the back of the postcard. Your picture becomes the place's stamp.
- **Share your picture** as a story: your postcard with its stamp and postmark, ready for Instagram, WhatsApp or your photo library.
- **Swap postcards with friends.** Scan each other's QR code in **Mailbox → Friends**, or send your code in a message. Every postcard you send goes to all your friends, and they can stamp a reply. You can send one from each place every 30 days, while you are within 1 km of it (5 km for lakes).
- **Get a notification** when a postcard arrives. On an iPhone this needs iOS 16.4 or later and the app on your Home Screen.
- **New here?** A short introduction shows once, and again from **How it works** on the **Album** page.
- **Look back on your year in stamps,** as a whole or month by month: places, countries, trail kilometres and a map that fills in.

## Put it on your phone

1. Open the [Wishpost link](https://frickacreeper.github.io/Wishpost/) on your phone.
2. **Android (Chrome):** open the menu (⋮) and choose **Add to Home screen** or **Install app**.
   **iPhone (Safari):** tap **Share**, then **Add to Home Screen**. From then on, open it from the Home Screen: that app keeps its own saved places, separate from Safari.
3. Open it once while you are online, so it can store the places on your phone.

Updates arrive by themselves. When one is ready, a small line under the category buttons lets you update with a tap. Otherwise it appears the next time you open the app.

## Without internet

Place lists, search and your saved places still work, and saved places keep their description, photo and trail route. The map itself, town search, directions and places you haven't opened need a connection.

## Your data

- Saved places, notes and pictures stay in your browser. **Clearing your browser data deletes them,** so save a backup file now and then with the export button (↑) on the **Album** page. Pictures are made smaller, and hidden details such as the exact position are removed.
- Postcards you send are stored in the app's [Supabase](https://supabase.com) project, where only you and the friends you sent them to can open them in the app. Whoever runs the app can see everything stored there. The backup file also holds your personal code, so keep it to yourself.
- Your location is used only after you allow it, for **Near me**, **Directions**, and to check that you are at a place when you take a picture there. That check happens on your phone.
- Some features use outside services. Directions send your start and destination to the FOSSGIS routing service, which logs requests. Town search sends the text you search for to Nominatim, and marking a place as visited or taking a picture there asks it which town the place is in. The map, photos and descriptions load from OpenFreeMap and Wikipedia, and routes of lesser-known trails from Overpass.

## Good to know

- Opening hours, trails and routes come from public data and can be wrong or out of date. Check official sources before you travel, especially in the mountains.
- Directions don't include live traffic, trains or buses, and don't follow you as you move. Every route has an **Open in Google Maps** button for that.
- Some descriptions are only available in German, French, Italian, Spanish or Catalan.

## Credits

- **Places, trails and borders:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The files in `data/` are derived from OpenStreetMap and available under the [ODbL](https://opendatacommons.org/licenses/odbl/).
- **Names and links:** [Wikidata](https://www.wikidata.org) (CC0).
- **Descriptions and photos:** [Wikipedia](https://www.wikipedia.org) and [Wikimedia Commons](https://commons.wikimedia.org), under their own licences. Photos in the screenshots:
  - [Eltz Castle](https://commons.wikimedia.org/wiki/File:Le_ch%C3%A2teau_d%27Eltz_%28Burg_Eltz%29_en_allemagne_%28cropped%29.jpg) by Clementp.fr, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
  - [Königssee](https://commons.wikimedia.org/wiki/File:K%C3%B6nigsee_in_Bayern.jpg) by Mtt1734, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
  - [Cologne Cathedral](https://commons.wikimedia.org/wiki/File:K%C3%B6lner_Dom_-_Westfassade_2022_ohne_Ger%C3%BCst-0968_b.jpg) by Raimond Spekking, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
  - [Cochem Castle](https://commons.wikimedia.org/wiki/File:Cochem_and_Reichsburg.jpg) by Kai Pilger, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)
- **Map:** [MapLibre](https://maplibre.org) (BSD-3-Clause, see `vendor/`), [OpenFreeMap](https://openfreemap.org), © [OpenMapTiles](https://www.openmaptiles.org).
- **QR codes:** [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) and [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0), licences in `vendor/`.
- **Typeface:** [Jost](https://indestructibletype.com/Jost.html), under the SIL Open Font License.
- **Country shapes:** [Natural Earth](https://www.naturalearthdata.com) (public domain).
- **Town search:** [Nominatim](https://nominatim.org).
- **Directions:** [FOSSGIS routing service](https://routing.openstreetmap.de/about.html).
