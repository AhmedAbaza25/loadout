# Requeue's website

One page, no build step. Open it through a server: `cd site && python3 -m http.server`.

- `index.html`, `style.css`, `site.js`: the page.
- `hero.js`: the first screen. Games are cartridges, held by the two halves of the logo. They stand at an angle in a stream that comes in at the lower right and leaves at the upper left (`PATH`), and it never stops: it slows a little for each game in front (`move`), and a change of speed runs through it from the front one outwards (`trail`). The page opens on the logo (`.gate`), which fills with what has really loaded, then parts, and the stream flies in.
- `three.js`: the parts of three.js that `hero.js` uses (MIT, `three.LICENSE.txt`), bundled by `make/three/build.sh`.
- `img/cart-*.webp`: the parts of a cartridge, for a computer without WebGL or with a slow graphics card. `hero.js` then stacks them on a flat canvas, with the same movement: `node site/make/flat.js`.
- `img/wave.webp`: the same scene as a picture, for reduced motion and until the cartridges are ready. Take it again with `node site/make/wave.js` after a change in `hero.js` or in the covers.
- `img/covers/*-l.webp`: the covers on the cartridges. The games and their order are `FACTS` in `hero.js`. `python3 site/make/carts.py` takes the ones that are not in the sample library, as their stores show them now.
- `img/arcade.webp`, `img/arcade-tall.webp` and the `.png` of each: the last section, an arcade machine in the same pixel art garden as the desk, with a player's gear around it. `node site/make/arcade/shoot.js <folder of the three package>` takes them and says where its screen is, for `.glass` in `style.css`.
- `img/share.jpg`: what a link to the page shows in a chat: `node site/make/share.js`. The address in `index.html` (canonical and `og:`) has to be the one the page is really at.
- `site.js`: the pages of the app pass through the window in a stream while you scroll (`#pages`), the widget with four of the app's ready looks and its sizes (the looks are `WPRE` in `prototype/app.js`: change both; the other options stay in the app, because the owner found a full panel too much), and the small moves of the other sections.
- `img/desk.webp`: the night desk behind the widget, a loop of 24 pictures (`img/desk.png` is one of them, for reduced motion). `desk-few` is the same with only the keyboard and the mouse, for a phone. `make/desk` models it in 3D, draws it at 480 by 270 and turns it into pixel art: `node site/make/desk/shoot.js <folder of the three package>`.
- `img/wall.webp`: the wallpaper on the monitor, the logo, large and lit, drawn in `make/mark.js`: `node site/make/wall.js`.
- The edge between two sections is `.cut` in `style.css`, and `site.js` slides it while the page scrolls.
- `img/chest.webp`: the chest beside "Your library stays on your PC". Four cartridges drop in, it closes, and the lock lights up: 45 pictures in one sheet, 9 in a line, that `site.js` steps through once when it comes into view and again when pressed. With reduced motion it is only the last one. `node site/make/chest/shoot.js <folder of the three package>` takes it.
- `arcade.js`: the arcade machine of the last section can be played. The stick and the four buttons are cut from the same 3D scene (`img/arcade-parts.png`); after a new `make/arcade/shoot.js`, put the numbers it prints in style.css, beside `--sx`.
- `img/abaza.png`: Abaza's plush, sitting beside the arcade and linking to their portfolio. It is their own character, and not under the license of this code.
- `img/halves.svg`: the logo's halves behind the pages of the app, the pattern of the year's card. It is used in this one section only.
- `make/mark.js`: the logo, its two halves and the word as paths. Everything in `make` that draws the logo takes it from here, and fills it with `evenodd`.
- Visits: `make/online.sh` adds Vercel Web Analytics to the page that goes online, and only there. A press on a download button is sent as a page named `/download`, `/copy-link` (a Mac), `/send-to-my-pc` (a phone) or `/coming-to-linux`, because custom events need a paid plan. The footer says that the website counts.
- Icons are pixel art, drawn as grids of letters in `make/icons.js`, which writes them into `index.html`. Two things are never drawn that way: Requeue's own logo and the marks of the launchers.
- `#inv` on the first screen is a player's item bar: five slots with what Requeue does. Its icons are in `make/icons.js` too, and the words are in `data-t` in `index.html`.
- Between the first screen and the pages of the app: `far` in `site.js` goes from 1 to 0 while the next section comes up. The first screen fades (`--out`), and the first window stands up out of its tilt. It follows the scroll both ways, and is off with reduced motion and on very low windows.
- `#folders`: a folder that Requeue reads. The rows are in `index.html`, and `site.js` runs the light down them when they come into view and on the button. The numbers are the sample library's.
- The download buttons follow the visitor: a phone sends the page to the PC, a Mac copies its link, and Linux says that its version is coming (`OS` in `site.js`). Change that one when there is a Linux version.
- `#slim` is the header with the download in it. It comes when somebody scrolls up.
- Where pixels belong: icons, the item bar, the loader's number, the name tag of the first screen, the desk, the chest and the arcade. Headings and text stay in Sora and Instrument Sans.
- `gem.js`, `widget-view.js`, `widget.css`: copies from `prototype/`, so the stones and the widget are the app's own. Copy them again after a change there.
- `img/`: pictures of the app. The covers in them, and in `img/covers/`, belong to the games' publishers and are not under this repository's license. If one asks for a cover to come out, take that game out of the samples and take the pictures again.
- `fonts/`: Sora, Instrument Sans and Press Start 2P (SIL Open Font License).
- The download goes to the newest release of the `loadout` repository. The version number is read from `latest.json` in `loadout-releases`, where installed copies look for updates.

## New pictures after the app changes
With the real covers (only in the private repository, because the public prototype has invented games):
```
python3 site/make/real.py    # a copy of the prototype with its real sample games
node site/make/shots.js      # takes the pictures and puts them in img/ (needs Playwright)
```
With the invented games of `make/art.js`:
```
node site/make/covers.js
python3 site/make/demo.py
node site/make/shots.js demo
```
