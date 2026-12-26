# The pictures of the READMEs

`tiles.html` draws them, and `node make.cjs` (Playwright and Pillow) saves them as `.webp` one folder up. The games are invented, from `site/`, so no store art is on a public page. After a change to the app, take new pictures in `site/make` first.

- `releases.md`: the page friends download from. `app/release.mjs lay` fills in the version, what is new and the SHA-256, and copies the pictures.
