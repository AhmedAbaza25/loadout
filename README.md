<p align="center"><img src="docs/readme/hero.webp" width="100%" alt="Loadout. All your PC games in one library"></p>

<p align="center">Loadout brings together Steam, Epic, Xbox, GOG, Ubisoft Connect, EA and the games in your own folders.<br>It counts your hours, keeps your achievements and helps you pick what to play tonight.</p>

<p align="center"><a href="https://github.com/AhmedAbaza25/loadout-releases/raw/main/Loadout-setup.exe"><img src="docs/readme/download.svg" height="56" alt="Download for Windows"></a></p>

<p align="center"><sub>Free and open source, AGPL-3.0 · Windows 10 or 11, 64-bit · <a href="https://github.com/AhmedAbaza25/loadout-releases">Latest version and what changed</a></sub></p>

<p align="center">
<img src="docs/readme/lib.webp" width="49%" alt="Every launcher, one library: covers from all your launchers side by side">
<img src="docs/readme/plan.webp" width="49%" alt="What to play today: a suggestion by mood and by how long you have">
<img src="docs/readme/year.webp" width="49%" alt="Your year in games: a quiz about your year and a card to share">
<img src="docs/readme/gem.webp" width="49%" alt="Finish something, open a stone: a rough rock beside the gem inside it">
<img src="docs/readme/runs.webp" width="49%" alt="Will it run on your PC: quality, resolution and frame rate to aim for">
<img src="docs/readme/desk.webp" width="49%" alt="Your games on the desktop: a widget with a row of covers and the time of the open game">
</p>

## And also

- **Local games count too.** Point Loadout at a folder. It finds the games and setup files in it, by name, and reads your hours and achievements from the save files when they are there.
- **Games you no longer have.** Old accounts, consoles and discs keep their place in the library, with your rating.
- **Prices in your own currency**, side by side from every store, with the lowest one there has been.
- **Copies of your saves**, made when a game closes, and put back only when you ask.
- **Get unstuck.** Answers and guides for the game you are in, with the spoilers covered.

## What each launcher gives

| | Installed games | Games you own | Past hours | Achievements |
|:--|:-:|:-:|:-:|:-:|
| **Steam** | ✓ | sign in | ✓ | ✓ |
| **Epic Games** | ✓ | ✓ | ✓ | sign in |
| **GOG** | ✓ | ✓ | ✓ | sign in |
| **Ubisoft Connect** | ✓ | ✓ | – | sign in |
| **EA app** | ✓ | sign in | – | sign in |
| **Xbox** | ✓ | – | sign in | sign in |
| **Battle.net, Rockstar, Riot, itch.io** | ✓ | – | – | – |

"Sign in" means one sign-in on the store's own page. Loadout never sees your password. Loadout counts your hours from the day you install it, for every launcher.

## Your PC, your data

Your library stays on your PC. Loadout has no account and no server of its own. It asks the stores and a few public sites about your games by name, and [this page](docs/app.md#pages-it-reads) lists them. The one thing it changes online is your Steam wishlist, when you change it in Loadout, and you can turn that off.

## Install

1. Download the file and open it.
2. Press **Install**. If Loadout is already on the PC the button says **Update**, and your library, ratings and settings stay.

After that Loadout updates itself. Settings, Updates turns that off.

> [!NOTE]
> The installer is not signed yet, so Windows may say that it does not know the publisher. The [page of the latest version](https://github.com/AhmedAbaza25/loadout-releases) gives the SHA-256 of the file, to compare with `Get-FileHash .\Loadout-setup.exe`.

## Work on it
| Folder | What is in it |
|---|---|
| `app/` | The app: Rust and Tauri 2, and the script that joins the screens to it |
| `prototype/` | The screens. They also run alone in a browser, with invented games |
| `site/` | The website |
| `stone-prompts/renderer/` | The shaders that draw the stones and the ranks |
| `brand/assets/` | The logo |

**The screens:** `cd prototype && python3 -m http.server`, then open the address it prints. There is no build step.

**The app:** `cd app && npm install && npm run dev`. It needs Node, [Rust](https://rustup.rs) and, on Windows, the Visual Studio C++ build tools.

**Tests:** `cd app && npm run ui && cd src-tauri && cargo test`.

[How Loadout is built](docs/app.md) goes through every part and where each fact comes from. Change a screen in `prototype/`, never in `app/dist`, which is made again on every build.

## Code signing policy
The installer is not signed yet. [The code signing policy](docs/code-signing.md) says who can approve a version and how it is built, and [the privacy page](docs/privacy.md) says what Loadout sends and where.

## License and credits
The code is under the [GNU Affero General Public License, version 3](LICENSE): use it, change it, and share your changes under the same license, also when you run a changed version as an online service. The name Loadout and its logo are not part of that license: call your own version something else.

- Save places come from [Ludusavi's manifest](https://github.com/mtkennerly/ludusavi-manifest), made from [PCGamingWiki](https://www.pcgamingwiki.com). The app downloads it, and it is not in this repository.
- `app/src-tauri/data/old-games.gz` lists names of old games and where [libretro-thumbnails](https://github.com/libretro-thumbnails) keeps their pictures. The pictures are not in this repository.
- The installer script started from [Tauri's](https://github.com/tauri-apps/tauri) template.
- The store icons are from [Simple Icons](https://simpleicons.org). The stores' names and marks belong to their owners, and Loadout is not made or approved by any of them.
- The fonts are Sora and Instrument Sans, under the SIL Open Font License.
- The games in `prototype/` are invented. The covers in the pictures on this page belong to the games' publishers, and Loadout is not made or approved by them. They are not under the license above.
