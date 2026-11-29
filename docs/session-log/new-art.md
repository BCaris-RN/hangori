2026-11-28 17:16 (machine clock) · slice/new-art, branched from origin/main c3d7d78 (PR #2 merged); carried over public/sprites, public/icons, sprite-manifest.json and art-source/.
Sprite.tsx now draws /sprites/<id>/<stage>.png scaled by size / canvas, bottom-centred; fit="contain" is used for the egg picker; Halloween keeps the pumpkin overlay plus a purple glow, and the bat wings and grid body are gone.
Icons: favicon and apple-touch-icon repointed in index.html, icon.svg deleted; .gitignore gets art-source/build/ and Claude outputs/; README Art row updated; 12 screenshots regenerated.
Added sprite-layout.ts and a test that checks the manifest against all 25 PNG sizes; the demo-ready spec no longer says the sprites are drawn in code.
Checks, run once: verify passed (134 tests in 9 files), build passed (precache 36 entries, sprites included), e2e 11 passed and 1 skipped by design.
