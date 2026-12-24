# Rawdah Quest · رحلة الروضة

A location-based collecting game for the plants, flowers and trees of Saudi neighbourhood gardens.
Players walk around and photograph a plant, the app recognises it from the picture, and pins it on a shared map with
its exact GPS position. Every finding earns points, unlocks species, badges and levels, and feeds a
leaderboard. The result is a photo inventory of local plants with counts and coordinates that you
can download at any time.

![Map, reward screen, confirmation and leaderboard](docs/screens.jpg)

**Live demo:** https://rawdah-quest.vercel.app (open it on a phone and allow location). Until a
database is connected (see "Saving data on Vercel") it adds sample explorers around wherever you are
and its data is cleared from time to time.

## Run it

Python 3.9 or newer, no packages to install. (Photo recognition is optional and needs one package
and Python 3.10, see below.)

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

## Automatic plant recognition

After a photo is taken, the app suggests up to three species with how sure it is, names the plant
part it could see, and lists the features to check (leaves, flowers, fruit, stem, shape). A good
match is selected for the player, who can change it or choose from the book. It covers the 39 listed
Saudi plants and any other plant. Plants outside the book can be logged too: they are worth 25
points, join the book for everyone and earn the Discoverer badge.

`recognise.py` can use one of two services:

| | Pl@ntNet (used when its key is set) | Claude |
| --- | --- | --- |
| Cost | Free for 500 photos a day, then it stops until midnight UTC | Paid per photo |
| Describes what it saw | Only which part of the plant | Yes, in English and Arabic |
| Set up | Get a key at https://my.plantnet.org and set `PLANTNET_API_KEY` | `pip install -r requirements.txt` (Python 3.10+), then `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart` |

```bash
PLANTNET_API_KEY=your-key python server.py
```

On Vercel, add `PLANTNET_API_KEY` as an environment variable in the project settings and redeploy.
Never put the key in the code. To use Claude there instead, set `ANTHROPIC_API_KEY`, or set
`RAWDAH_PAID_AI=1` to bill the Vercel account through AI Gateway.

Scientific names outside the book are checked against the [GBIF](https://www.gbif.org) catalogue:
names that do not exist are dropped and old names become the current ones. Only the name is sent.

A player gets 40 recognitions a day and all players together 500 (`--identify-per-day`, or
`RAWDAH_IDENTIFY_PER_DAY` on Vercel, where the count restarts when the function is recycled). When
recognition is off, over its limit or unreachable, players choose the species themselves.

## How the game works

1. Tap the pink camera button, take a photo, accept the recognised species or choose it.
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
- The same species logged within 16 m of an existing pin counts as the same plant, whoever logged
  it: it is rejected, and the player is offered to confirm the existing one instead. A different
  species may be right beside it. The distance is `SAME_PLANT_M` in `server.py`. A row of the same
  tree planted closer than that is counted as fewer trees.
- A photo can be used only once.
- Scores are worked out on the server, never by the phone.
- Photos are re-encoded on the phone before upload, which shrinks them and removes embedded metadata.

There are 39 species, 10 levels, 14 badges, an all-time board and a last-7-days board. The interface
is in English and Arabic.

## Getting the data out

| Address | Contents |
| --- | --- |
| `/api/export.csv` | One row per plant: names (English, Arabic, scientific), type, latitude, longitude, accuracy, finder, time, confirmations, how it was identified, recognition confidence, visible attributes, photo link. Opens in Excel. |
| `/api/export.geojson` | The same as map points for QGIS, Google Earth or geojson.io. |
| `/api/stats` | Count of logged plants per species. |

Both downloads are also linked from the "Me" tab. Everything is stored in the data folder:
`rawdah.db` (SQLite) and `photos/`. Back up that folder to back up the game.

## Saving data on Vercel

Vercel keeps no files, so there the players, finds and photos go to a shared
[Turso](https://turso.tech) database (`store.py`). Its Starter plan is free, needs no card and holds
5 GB, roughly 15,000 photos.

1. Open https://vercel.com/marketplace/tursocloud, choose **Install** and the **Starter** plan.
2. Create a database in the region nearest the function (Virginia, `us-east-1`) and connect it to the
   project. That adds `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` to the project by itself.
3. Redeploy.

No sample players are added once a database is connected; `RAWDAH_DEMO=1` brings them back. If the
database cannot be reached the app reports an error and never saves somewhere temporary instead.
Download `/api/export.csv` now and then as a backup.

`POST /api/me/delete` with a player's `X-Token` removes that player and everything they logged.

## Removing wrong finds

Open `/admin` and sign in with the password in the `RAWDAH_ADMIN_KEY` environment variable (at least
12 characters; without it the page stays closed). Removing a find deletes its photo, its
confirmations and the points and badges they gave. This cannot be undone.

## Changing the plant list

Edit `static/plants.json`. Each entry has an id, English, Arabic and scientific names, a `type`
(tree, shrub, flower, herb, succulent), a `rarity`, a one-line fact in both languages, and how it
is drawn: `form` (palm, fanpalm, tree, acacia, conifer, shrub, flower, herb, succulent, cactus,
grass) with a foliage colour `c1` and a flower or fruit colour `c2`. `traits` lists the features to check. Restart the server afterwards.

## Project layout

```
server.py            game rules, API, storage (standard library only)
recognise.py         plant recognition from a photo (optional)
store.py             shared database for hosted play (optional)
api/index.py         entry point for the Vercel demo
static/              the app: index.html, app.css, app.js, art.js, plants.json
static/vendor/       Leaflet 1.9.4 (map library, BSD-2-Clause)
tests/               python -m unittest discover -s tests -t .
```

Map tiles come from OpenStreetMap's public tile servers, which are meant for light use. For a large
event, switch the tile URL in `static/app.js` to a provider you have an account with.

## Limits worth knowing

- Recognition can be wrong, above all for look-alike species and distant photos, and its confidence is
  an estimate. Confirmations by other players are the check on it.
- With recognition on, photos go to the recognition service. Tell your players.
- A player is a name plus a key kept in that phone's browser. Clearing browser data loses the
  account. There are no passwords or emails.
- Player names, photos and plant positions are visible to every player, so remind people to stick
  to public gardens and not to photograph private homes.
