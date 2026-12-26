# Loadout's website

One page, no build step. Open it through a server: `cd site && python3 -m http.server`.

- `index.html`, `style.css`, `site.js`: the page.
- `gem.js`, `widget-view.js`, `widget.css`: copies from `prototype/`, so the stones and the widget are the app's own. Copy them again after a change there.
- `img/`: pictures of the app. **The games in them are invented** and their covers are drawn in `make/art.js`, so no other company's art is on the page or in this folder.
- `fonts/`: Sora and Instrument Sans (SIL Open Font License).
- The download goes to the `loadout-releases` repository. The version number is read from its `latest.json`.

## New pictures after the app changes
```
node site/make/covers.js     # draws the covers and banners (needs Playwright)
python3 site/make/demo.py    # a copy of the prototype with the invented games
node site/make/shots.js      # takes the pictures and puts them in img/
```
