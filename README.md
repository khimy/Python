# Rawdah Quest · رحلة الروضة

A location-based collecting game for the plants, flowers and trees of Saudi neighbourhood gardens.
Players walk around, photograph a plant, pick its species, and the app pins it on a shared map with
its exact GPS position. Every finding earns points, unlocks species, badges and levels, and feeds a
leaderboard. The result is a photo inventory of local plants with counts and coordinates that you
can download at any time.

![Map, reward screen, confirmation and leaderboard](docs/screens.jpg)

**Live demo:** https://rawdah-quest.vercel.app (open it on a phone and allow location). The demo adds
sample explorers around wherever you are, and its data is cleared from time to time.

## Run it

Python 3.9 or newer, no packages to install.

```bash
python server.py                 # http://localhost:8000
python server.py --port 9000 --data /path/to/data
```

To preview with a populated map and leaderboard, add demo players around any point, and remove
them again before real play:

```bash
python server.py --seed-demo 24.7136,46.6753
python server.py --clear-demo
```

### Playing on phones

Phone browsers only share GPS with pages served over **HTTPS**. `localhost` works for trying it on
your own computer; for real play, put the server behind HTTPS (any host or reverse proxy that gives
you a certificate will do) and share that address. Players can then use "Add to Home Screen" to
install it like an app.

### Demo on Vercel

`vercel.json` and `api/index.py` let the repository deploy to Vercel as it is: import it in Vercel
and it serves the app from `static/` and runs the game as a function in demo mode. Vercel functions
have no permanent disk, so players, scores and photos live in temporary storage and disappear
whenever Vercel recycles the function. That suits a demo. For real play, run `server.py` on a
machine with a disk, or move storage to a hosted database first. `python server.py --demo` gives
the same demo behaviour locally.

## How the game works

1. Tap the pink camera button, take a photo, choose the species.
2. The phone's best GPS reading is saved with the photo (latitude, longitude, accuracy, altitude).
3. A reward screen plays and the plant appears on everyone's map.
4. Plants found by other players show up as nearby targets. Walk to within 50 m and take your own
   photo to confirm one.

| Reward | Points |
| --- | --- |
| Plant found | 10 common · 25 uncommon · 50 rare · 120 legendary |
| New species for you | 2× the plant's value on top |
| First explorer ever to log that species | +30 |
| Precise location | +10 at ±10 m or better, +5 at ±20 m |
| Daily streak (first plant of the day) | +5 per day in a row, up to +30 |
| Confirming someone else's finding | +15 (the finder gets +5) |

Rules that keep the data clean:

- A photo and a GPS reading of ±50 m or better are required (`--max-accuracy` changes the limit).
- The same species logged within 6 m of an existing pin counts as the same plant: it is rejected,
  and the player is offered to confirm the existing one instead.
- Scores are worked out on the server, never by the phone.
- Photos are re-encoded on the phone before upload, which shrinks them and removes embedded metadata.

There are 39 species, 10 levels, 13 badges, an all-time board and a last-7-days board. The interface
is in English and Arabic.

## Getting the data out

| Address | Contents |
| --- | --- |
| `/api/export.csv` | One row per plant: names (English, Arabic, scientific), type, latitude, longitude, accuracy, finder, time, confirmations, photo link. Opens in Excel. |
| `/api/export.geojson` | The same as map points for QGIS, Google Earth or geojson.io. |
| `/api/stats` | Count of logged plants per species. |

Both downloads are also linked from the "Me" tab. Everything is stored in the data folder:
`rawdah.db` (SQLite) and `photos/`. Back up that folder to back up the game.

## Changing the plant list

Edit `static/plants.json`. Each entry has an id, English, Arabic and scientific names, a `type`
(tree, shrub, flower, herb, succulent), a `rarity`, a one-line fact in both languages, and how it
is drawn: `form` (palm, fanpalm, tree, acacia, conifer, shrub, flower, herb, succulent, cactus,
grass) with a foliage colour `c1` and a flower or fruit colour `c2`. Restart the server afterwards.

## Project layout

```
server.py            game rules, API, storage (standard library only)
api/index.py         entry point for the Vercel demo
static/              the app: index.html, app.css, app.js, art.js, plants.json
static/vendor/       Leaflet 1.9.4 (map library, BSD-2-Clause)
tests/test_game.py   python -m unittest discover -s tests -t .
```

Map tiles come from OpenStreetMap's public tile servers, which are meant for light use. For a large
event, switch the tile URL in `static/app.js` to a provider you have an account with.

## Limits worth knowing

- Players identify the species themselves; confirmations by other players are the check on that.
- A player is a name plus a key kept in that phone's browser. Clearing browser data loses the
  account. There are no passwords or emails.
- Player names, photos and plant positions are visible to every player, so remind people to stick
  to public gardens and not to photograph private homes.
