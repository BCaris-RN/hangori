import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { COMPANION_IDS } from "@/domain/companions/roster";
import manifest from "./sprite-manifest.json";
import { STAGE_FILL, frameFor, imageBox, spriteUrl, type SpriteStage } from "./sprite-layout";

const STAGES: SpriteStage[] = [0, 1, 2, 3, 4];
const SIZES = [56, 64, 72, 96, 176, 192];
const PNG_SIGNATURE = "89504e470d0a1a0a";

/** Width and height from a PNG's IHDR chunk. */
function pngSize(id: string, stage: number): { width: number; height: number } {
  const bytes = readFileSync(resolve(process.cwd(), "public", "sprites", id, `${stage}.png`));
  expect(bytes.subarray(0, 8).toString("hex"), `${id}/${stage}.png signature`).toBe(PNG_SIGNATURE);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

const longer = (box: { width: number; height: number }) => Math.max(box.width, box.height);

describe("sprite manifest and the PNG files", () => {
  it("lists all five companions, with a frame for the egg and each of the four stages", () => {
    expect(Object.keys(manifest.companions).sort()).toEqual([...COMPANION_IDS].sort());
    for (const id of COMPANION_IDS) {
      const stages = manifest.companions[id].frames.map((f) => f.stage);
      expect(stages, id).toEqual(STAGES);
    }
  });

  it("matches the size of every PNG on disk", () => {
    for (const id of COMPANION_IDS) {
      for (const stage of STAGES) {
        const { w, h } = frameFor(id, stage);
        expect(pngSize(id, stage), `${id}/${stage}.png`).toEqual({ width: w, height: h });
      }
    }
  });
});

describe("sprite layout", () => {
  it("builds the image URL from the companion and stage", () => {
    expect(spriteUrl("hangori", 0)).toBe("/sprites/hangori/0.png");
    expect(spriteUrl("sprig", 4)).toBe("/sprites/sprig/4.png");
  });

  it("fills 60%, 70%, 80%, 90% and 100% of the box for stages 0 to 4", () => {
    expect(STAGES.map((s) => STAGE_FILL[s])).toEqual([0.6, 0.7, 0.8, 0.9, 1]);
  });

  it("fits each frame's longer side to its stage's share of the box, and never overflows", () => {
    for (const id of COMPANION_IDS) {
      for (const size of SIZES) {
        for (const stage of STAGES) {
          const box = imageBox(id, stage, size);
          const target = size * STAGE_FILL[stage];
          expect(Math.abs(longer(box) - target), `${id}/${stage}@${size}`).toBeLessThanOrEqual(0.5);
          expect(box.width).toBeLessThanOrEqual(size);
          expect(box.height).toBeLessThanOrEqual(size);
        }
      }
    }
  });

  it("makes a companion bigger at every stage, so growth is always visible", () => {
    for (const id of COMPANION_IDS) {
      for (const size of SIZES) {
        const sides = STAGES.map((stage) => longer(imageBox(id, stage, size)));
        for (let i = 1; i < sides.length; i++) {
          expect(sides[i], `${id}@${size} stage ${i}`).toBeGreaterThan(sides[i - 1]);
        }
      }
    }
  });

  it("never draws a stage tiny: stage 1 and up use at least 70% of the box, the egg 60%", () => {
    for (const id of COMPANION_IDS) {
      for (const stage of STAGES) {
        const share = longer(imageBox(id, stage, 176)) / 176;
        expect(share, `${id}/${stage}`).toBeGreaterThanOrEqual(stage === 0 ? 0.59 : 0.69);
      }
    }
  });

  it("makes stage 4 fill the whole box", () => {
    for (const id of COMPANION_IDS) expect(longer(imageBox(id, 4, 176)), id).toBe(176);
  });

  it("keeps each frame's aspect ratio, within a pixel of rounding", () => {
    for (const id of COMPANION_IDS) {
      for (const stage of STAGES) {
        const { w, h } = frameFor(id, stage);
        const box = imageBox(id, stage, 192);
        expect(Math.abs(box.width / box.height - w / h), `${id}/${stage}`).toBeLessThan(0.02);
      }
    }
  });

  it("fills the whole box with contain, whatever the stage", () => {
    for (const id of COMPANION_IDS) {
      for (const stage of STAGES) {
        expect(longer(imageBox(id, stage, 64, "contain")), `${id}/${stage}`).toBe(64);
      }
    }
  });

  it("shows an egg larger with contain than with the default stage fill", () => {
    for (const id of COMPANION_IDS) {
      expect(longer(imageBox(id, 0, 64, "contain")), id).toBeGreaterThan(longer(imageBox(id, 0, 64)));
    }
  });
});
