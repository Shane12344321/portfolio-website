#!/bin/sh
# Assembles src/ into two outputs:
#   artifact.html: fragment for the Artifact publisher (no doctype/html/head/body)
#   index.html: standalone page for any static host
#   hq.js: the 3D room, fetched separately and only by windows wide enough to show it
cd "$(dirname "$0")"
cat src/hq-core.js src/hq-fx.js src/hq-models.js src/hq-main.js > hq.js
HQV=$(cksum hq.js | cut -d' ' -f1) # changes with the file, so a new room is never served from an old cache
page() {
  cat src/head.html
  echo '<style>'; cat src/fonts.css src/room.css src/office.css src/screen.css src/apps.css src/hq.css; echo '</style>'
  cat src/body.html
  echo '<script>'; cat src/content.js src/core.js src/music.js src/wm.js src/art.js src/office.js src/views.js src/demos.js src/md.js src/apps.js src/boot.js src/hq-load.js; echo '</script>'
}
frag() { page | sed "s/__HQV__/$HQV/g"; }
# Published anywhere else, the fragment fetches its fonts, three.js and the room from the live site
SITE=https://shanesarosh.xyz
frag | sed -e "s#\([\"'(]\)/fonts/#\1$SITE/fonts/#g" -e "s#\([\"'(]\)/vendor/#\1$SITE/vendor/#g" -e "s#'/hq\.js#'$SITE/hq.js#g" > artifact.html
{
  echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  frag | sed -n '1,/<\/style>/p'
  echo '</head><body>'
  frag | sed '1,/<\/style>/d'
  echo '</body></html>'
} > index.html
# The plain text version of the portfolio, from the same content
node tools/text.mjs
