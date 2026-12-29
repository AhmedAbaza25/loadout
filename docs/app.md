# How Requeue is built

## The app (`app/`)
Tauri 2: a Rust core for the PC, and the prototype's own screens as the interface. One code base for Windows and Linux.

| Part | What it does |
|---|---|
| `src-tauri/src/steam.rs`, `vdf.rs` | Steam's libraries, hours and unlocked achievements, from Steam's own files |
| `src-tauri/src/epic.rs` | Epic: the files of its new launcher (`com.epicgames.eglv2`) and of the old one. Owned and installed games, and play time |
| `src-tauri/src/stores.rs` | The other launchers, and which of them are really on the PC: the launcher's program must exist, a registry key alone does not count. On Linux, Epic and GOG games come from Heroic |
| `src-tauri/src/account.rs` | Steam's own sign-in page in a separate window. Reads the owned games and the wishlist from it, and adds or removes a wishlist game with the site's own requests (`/api/addtowishlist`, `/api/removefromwishlist`, not a public API). The password never reaches the app, and that window can call no command |
| `src-tauri/src/found.rs` | Folders the player adds: finds the game or its setup inside |
| `src-tauri/nsis` | The Windows installer: `installer.nsi` is Tauri's template with our pages, `look.nsh` draws them, `art/` is made by `installer/art.cjs` |
| `src-tauri/src/watch.rs` | Notices a game opening and closing. It only looks at which programs run |
| `src-tauri/src/pc.rs` | Drives, processor, graphics card, memory, screen, accent colour |
| `src-tauri/src/book.rs` | A list of 50,000 games with their save places (Ludusavi's manifest). Finds saves and their dates, and games by name |
| `prototype/mood.js`, `feel.js` | What to play today: scores each game by the players' tags, its length, the genre and what the player likes, and gives the reason. `feel.js` has the sample tags of the prototype only |
| `src-tauri/src/signin.rs` | The sign-ins of GOG, Epic, Xbox (in a window of the app, or in the browser when the player asks), EA and Ubisoft, and the achievements they give |
| `src-tauri/src/vault.rs` | Windows Credential Manager, where the keys of accounts are kept |
| `src-tauri/src/history.rs`, `galaxy.rs` | Play from before Requeue: Steam's logs, screenshots and achievements, Windows' own count, GOG Galaxy's database |
| `src-tauri/src/backup.rs` | Copies of saves and bringing one back. Where the saves are comes from `book.rs` |
| `src-tauri/src/ubisoft.rs` | Ubisoft Connect's own cache: the games owned, installed or not |
| `src-tauri/src/deals.rs` | IsThereAnyDeal: prices of all stores and the lowest price ever, with the player's own free key |
| `src-tauri/src/update.rs`, `release.mjs` | New versions: looks at `latest.json` in `loadout-releases`, brings the file and installs it only if Requeue's key signed it |
| `src-tauri/src/frame.rs` | The window without a title bar, and Windows 11's snap layouts on the maximise button |
| `src-tauri/src/widget.rs`, `ui/widget.*` | The desktop widget |
| `src-tauri/src/net.rs` | Reads pages from a fixed list of sites and keeps them for a while |
| `src-tauri/src/main.rs` | The commands the screens can call, the tray, saving, the report |
| `ui/live.js` | Joins the screens to the core. Fills the `HOST` hooks in `prototype/app.js` |
| `../prototype/scores.js` | Rough speed of processors and graphics cards, for "On this PC" |
| `../prototype/whatif.js` | Try another PC: the same games on other parts, with DLSS, frame generation and ray tracing |
| `build-ui.mjs` | Puts `prototype/` and `ui/` together into `dist/` |

The screens live in `prototype/` once. `HOST` is null in the browser, so the prototype keeps its samples, and is filled in the app, which has none.

- **Run while building:** `cd app && npm install && npm run dev`. Needs [Rust](https://rustup.rs) and, on Windows, the Visual Studio C++ build tools.
- **Make an installer:** `npm run build`. From Linux for Windows: `npx tauri build --target x86_64-pc-windows-gnu --bundles nsis`.
- **Safety:** the window runs only the app's own scripts and may call only the app's own commands (`capabilities/`). Steam's sign-in page has no way into the app. The internet is read through `net.rs`, from the listed sources only, also when a page moves. The library stays on the PC. The only thing sent out is a change to the Steam wishlist, to Steam, with the player's own sign-in (`account.rs`, `wish()`).
- **Light on the PC:** in the tray or minimized the page stops drawing and gives its memory back (`awake()`), and only the play timer goes on. A running program is looked up once. Sizes of launcher games and Steam's cache are read again only when they changed. A page that Steam would not send again waits 10 minutes (`tried`). Saved pages go after 45 days or past 150 MB.
- **Tests:** `cd app/src-tauri && cargo test`.
- **When something is missing on a PC:** Settings, Your data, Save a report. Or `LoadoutLibrary.exe --report file.json`. The report lists games and folders on that PC, so it is for the player to share or not.
- The library is saved in the app data folder as `library.json`, with the copy before it beside it.

### Pages it reads
`www.gamerpower.com` (giveaways of every store), `docs.google.com` (the feedback form, only when somebody sends feedback), `store.steampowered.com` (search, name suggestions, details, in the player's country), `steamcommunity.com` (achievement lists, guides), `catalog.gog.com` and `reco-public.rec.mp.microsoft.com` (GOG and Xbox in Discover), `itch.io` (its new and popular feed and its on sale feed, read every 8 hours, never answered to a cloud session), `api.isthereanydeal.com` (only with the player's key), the sites of GOG, Epic, EA and Ubisoft with `gogdb.org` (only after a sign-in there, for achievements), `raw.githubusercontent.com` (Ludusavi's list once a month, and `latest.json`), `api.steampowered.com` (pictures, public wishlist), `store-site-backend-static.ak.epicgames.com` (free games), `catalog.gamepass.com` and `displaycatalog.mp.microsoft.com` (Game Pass), `open.er-api.com` (dollar rate). All answered on 25 December 2026. `www.wikidata.org` and `en.wikipedia.org` (old and console games in Played before, and their covers) limit how often one address may ask, so the search waits until the typing stops and keeps answers for 30 days. Epic's and Microsoft's are not documented and can change. Trailers stream from `video.akamai.steamstatic.com` through hls.js. A game that Steam does not have gets its cover from `displaycatalog.mp.microsoft.com`. No key is used, and the only sign-in is Steam's, which the player may skip.

## Where each fact comes from
| Fact | Store game | Local game |
|---|---|---|
| Installed or not | Store files on the PC | The folder the player browsed to |
| Folder, drive, size | Store files on the PC | Read from that folder |
| Playtime | Store, plus the live session counted on the PC | Counted by the app whenever the game's .exe is running |
| Achievement names | Store, or Steam's list of the same game | Steam's list |
| Achievements unlocked | Store account | Save or achievement file, where a reader exists; ticked by hand otherwise |
| Completion | Unlocked share of achievements | Same, or set by hand if nothing can be read |

Stores report achievements, not story progress, so completion means the share of achievements unlocked.

## Made with
- Save places come from [Ludusavi's manifest](https://github.com/mtkennerly/ludusavi-manifest), made from [PCGamingWiki](https://www.pcgamingwiki.com). The app downloads it.
- `app/src-tauri/data/old-games.gz` lists names of old games and where [libretro-thumbnails](https://github.com/libretro-thumbnails) keeps their pictures.
- `app/ui/years.js` lists known games of each year from [Wikidata](https://www.wikidata.org) (CC0). The app loads their covers from Wikipedia.
- The installer script started from [Tauri's](https://github.com/tauri-apps/tauri) template. The website's 3D uses [three.js](https://threejs.org).
- The store icons are from [Simple Icons](https://simpleicons.org). The fonts are Sora, Instrument Sans and Press Start 2P, under the SIL Open Font License.
- The games in `prototype/` are invented.
