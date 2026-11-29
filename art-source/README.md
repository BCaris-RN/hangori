# Companion art: sources and pipeline

The five sheets in this folder are the source art for the companions. Each one is a single row of five sprites: the egg (stage 0), then stages 1 to 4.

- **Made with:** Adobe Firefly (Text to Image), from prompts written for Hangori. All five companions are original characters.
- **Native size:** each sheet is a 240 x 131 pixel image that Firefly upscaled to 1408 x 768. The pipeline recovers that grid, so every sprite in the app is true pixel art at its native size.

## Pipeline (`tools/`)

Run from this folder (`art-source/`), in order. Scratch files go to `build/`, which is not committed:

1. `python tools/split.py`: removes the white background (including enclosed pockets and Mochi's glow) and finds the five sprites on each sheet.
2. `python tools/snap.py`: samples each sprite on the 240-wide pixel grid, drops stray pixels, and gives each companion one shared palette.
3. `python tools/export.py`: writes `public/sprites/<companion>/<stage>.png`, `src/ui/sprite-manifest.json` and the app icons in `public/icons/`.

Needs Python 3 with Pillow, NumPy and SciPy. The pipeline runs outside the app build; the app only uses the exported PNGs.
