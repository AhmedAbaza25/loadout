# Loadout's website

One page, no build step. Open it through a server: `cd site && python3 -m http.server`.

- `index.html`, `style.css`, `site.js`: the page.
- `gem.js`, `widget-view.js`, `widget.css`: copies from `prototype/`, so the stones and the widget are the app's own. Copy them again after a change there.
- `img/`: pictures of the app. The covers in them, and in `img/covers/`, belong to the games' publishers and are not under this repository's license. If one asks for a cover to come out, take that game out of the samples and take the pictures again.
- `fonts/`: Sora and Instrument Sans (SIL Open Font License).
- The download goes to the `loadout-releases` repository. The version number is read from its `latest.json`.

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
