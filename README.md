<p align="center"><a href="https://requeue-game.vercel.app"><img src="docs/readme/hero.webp" width="100%" alt="Requeue. All your PC games in one library"></a></p>

<p align="center">Steam, Epic, Xbox, GOG and the games in your own folders, side by side.<br>Requeue counts your hours, keeps your achievements and helps you pick what to play tonight.<br><sub>Requeue was called Loadout until version 0.3.17. It is the same app.</sub></p>

<p align="center"><a href="https://github.com/AhmedAbaza25/requeue/releases/latest/download/Loadout-setup.exe"><img src="docs/readme/download.svg" height="56" alt="Download for Windows"></a></p>

<p align="center"><b><a href="https://requeue-game.vercel.app">See the website</a></b> · <a href="https://github.com/AhmedAbaza25/requeue/releases">What is new</a> · <a href="https://github.com/AhmedAbaza25/requeue/issues">Report a problem</a><br><sub>Free and open source · Windows 10 or 11 · 10 MB · Linux is coming soon</sub></p>

<p align="center">
<img src="docs/readme/lib.webp" width="49%" alt="Every launcher, one library: covers from all your launchers side by side">
<img src="docs/readme/plan.webp" width="49%" alt="What to play today: a suggestion by mood and by how long you have">
<img src="docs/readme/year.webp" width="49%" alt="Your year in games: a quiz about your year and a card to share">
<img src="docs/readme/gem.webp" width="49%" alt="Finish something, open a stone: a rough rock beside the gem inside it">
<img src="docs/readme/runs.webp" width="49%" alt="Will it run on your PC: quality, resolution and frame rate to aim for">
<img src="docs/readme/desk.webp" width="49%" alt="Your games on the desktop: a widget with a row of covers and the time of the open game">
</p>

## Why you can trust it

- **Your library stays on your PC.** There is no Requeue account, no server of ours, and no analytics in the app.
- **It never sees your passwords.** You sign in on the store's own page. What keeps you signed in is stored in Windows Credential Manager.
- **It leaves your games alone.** Launcher files and saves are only read. A save is written back only when you restore a copy yourself.
- **Every update is checked.** Requeue installs an update only when its signature is ours, and never while a game runs.
- **All the code is here.** [This page](docs/app.md#pages-it-reads) lists every site it asks for covers, prices and guides.

> [!NOTE]
> **The download is still version 0.3.17, under the name Loadout.** The first version called Requeue is 0.3.18. It is on its way to the Microsoft Store, and its code is in the branch [store-package](https://github.com/AhmedAbaza25/requeue/tree/store-package). The setup file follows, and an installed copy will update to it.
>
> Requeue is in beta and its installer is not signed yet, so Windows may say that it does not know the publisher. The [download page](https://github.com/AhmedAbaza25/requeue/releases/latest) has the SHA-256 of the file, so you can check that yours is the same.

## What it reads from each launcher

| | Installed games | Games you own | Past hours | Achievements |
|:--|:-:|:-:|:-:|:-:|
| **Your own folders** | ✓ | setup files | from saves | from saves |
| **Steam** | ✓ | sign in | ✓ | ✓ |
| **Epic Games** | ✓ | ✓ | ✓ | sign in |
| **GOG** | ✓ | ✓ | ✓ | sign in |
| **Ubisoft Connect** | ✓ | ✓ | – | sign in |
| **EA app** | ✓ | sign in | – | sign in |
| **Xbox** | ✓ | – | sign in | sign in |
| **Battle.net, Rockstar, Riot, itch.io** | ✓ | – | – | – |

From the day you install it, Requeue counts your hours itself, for every game. Moving from Playnite? It brings your library with you.

## Build it yourself

```
cd app
npm install
npm run dev
```

You need Node, [Rust](https://rustup.rs) and, on Windows, the Visual Studio C++ build tools. [How Requeue is built](docs/app.md) explains the parts, the tests and what Requeue is made with.

## Code signing policy

The installer is not signed yet. [The code signing policy](docs/code-signing.md) says who can approve a version and how it is built, and [the privacy page](docs/privacy.md) says what Requeue sends and where.

## License

[AGPL-3.0](LICENSE): use it, change it, and share your changes the same way. The name, the logo and the character in `site/img` are not part of it. Game covers and store names belong to their owners, who did not make or approve Requeue.

<p align="center"><sub>Made by <a href="https://www.abazyat.com/">Abaza</a></sub></p>
