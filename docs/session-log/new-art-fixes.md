2026-11-28 19:48 (machine clock) · slice/new-art, four fixes on top of b9542c5.
Sizing: sprite-layout.ts now fits each frame inside 60/70/80/90/100% of the box for stages 0 to 4 (contain stays at 100%); the layout test checks the shares, growth at every stage, aspect ratio and no overflow.
Pumpkin: anchored to the drawn image's top-right corner through a wrapper the size of the image; placed exactly on the corner it covered the companion's face, so two of its three cells sit outside the image, beside the corner.
Removed scripts/gen-icons.mjs (no package.json script ran it, so package.json is untouched); README gets the live-demo link at the top and in Set up; 9 screenshots regenerated.
Checks, run once: verify passed (136 tests in 9 files), build passed (36 precache entries), e2e 11 passed and 1 skipped by design.
