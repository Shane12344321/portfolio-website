# Working on this site

- The current homepage lives in `src/home.html`. Run `sh build.sh` and commit the rebuilt `index.html` with it.
- The legacy room is assembled from `src/` by `sh build.sh` (needs Node). It writes `hq.js` (the 3D room, desktop only), `text/index.html` and the git-ignored `artifact.html`. Edit `src/`, never the outputs, and commit the rebuilt outputs.
- `vendor/three-hq.js` is three.js plus the add-ons the room imports, built by `sh tools/vendor-three.sh` (needs npm). Rerun it only when changing the three.js version or the import list, and bump the `?v=` in `src/head.html` and `src/hq-main.js`.
- Fonts are self-hosted in `fonts/`; the `@font-face` rules are in `src/fonts.css`.
- Hosting is GitHub Pages (gzip, 10-minute cache). To preview, serve the repo root with any static server; opening `index.html` from disk does not load `/fonts`, `/vendor` or `/hq.js`.
- Other directories (`fat/`, `car/`, `acrostic/`, `chalk/`, `motorq/`, `old/`) are separate pages and are not part of the build.
