import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { COMPANION_IDS } from "@/domain/companions/roster";
import manifest from "./sprite-manifest.json";
import { frameFor, imageBox, spriteUrl, type SpriteStage } from "./sprite-layout";

const STAGES: SpriteStage[] = [0, 1, 2, 3, 4];
const PNG_SIGNATURE = "89504e470d0a1a0a";

/** Width and height from a PNG's IHDR chunk. */
function pngSize(id: string, stage: number): { width: number; height: number } {
  const bytes = readFileSync(resolve(process.cwd(), "public", "sprites", id, `${stage}.png`));
  expect(bytes.subarray(0, 8).toString("hex"), `${id}/${stage}.png signature`).toBe(PNG_SIGNATURE);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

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

  it("sets each canvas to the companion's biggest frame side, so nothing overflows", () => {
    for (const id of COMPANION_IDS) {
      const { canvas, frames } = manifest.companions[id];
      const biggest = Math.max(...frames.flatMap((f) => [f.w, f.h]));
      expect(canvas, id).toBe(biggest);
    }
  });
});

describe("sprite layout", () => {
  it("builds the image URL from the companion and stage", () => {
    expect(spriteUrl("hangori", 0)).toBe("/sprites/hangori/0.png");
    expect(spriteUrl("sprig", 4)).toBe("/sprites/sprig/4.png");
  });

  it("scales every stage of a companion by size / canvas, and never overflows the box", () => {
    for (const id of COMPANION_IDS) {
      for (const size of [56, 72, 96, 176, 192]) {
        for (const stage of STAGES) {
          const { w, h, canvas } = frameFor(id, stage);
          const box = imageBox(id, stage, size);
          expect(box.width, `${id}/${stage}@${size} width`).toBe(Math.round((w * size) / canvas));
          expect(box.height, `${id}/${stage}@${size} height`).toBe(Math.round((h * size) / canvas));
          expect(box.width).toBeLessThanOrEqual(size);
          expect(box.height).toBeLessThanOrEqual(size);
        }
      }
    }
  });

  it("makes the biggest frame fill the box, so a companion grows toward it", () => {
    for (const id of COMPANION_IDS) {
      const size = 176;
      const largest = Math.max(
        ...STAGES.map((stage) => {
          const box = imageBox(id, stage, size);
          return Math.max(box.width, box.height);
        }),
      );
      expect(largest, id).toBe(size);
    }
  });

  it("uses one scale for every stage of a companion, so a taller frame is drawn proportionally taller", () => {
    const { w: w1, h: h1 } = frameFor("hangori", 1);
    const { w: w4, h: h4 } = frameFor("hangori", 4);
    const small = imageBox("hangori", 1, 160);
    const large = imageBox("hangori", 4, 160);
    expect(large.height / small.height).toBeCloseTo(h4 / h1, 1);
    expect(large.width / small.width).toBeCloseTo(w4 / w1, 1);
  });

  it("scales a frame to fill the box when fit is contain, whatever its stage", () => {
    for (const id of COMPANION_IDS) {
      for (const stage of STAGES) {
        const { w, h } = frameFor(id, stage);
        const box = imageBox(id, stage, 64, "contain");
        expect(Math.max(box.width, box.height), `${id}/${stage}`).toBe(64);
        // Aspect ratio is kept, within a pixel of rounding.
        expect(Math.abs(box.width / box.height - w / h)).toBeLessThan(0.06);
      }
    }
  });

  it("shows an egg larger with contain than with the shared canvas scale", () => {
    for (const id of COMPANION_IDS) {
      const shared = imageBox(id, 0, 64);
      const contain = imageBox(id, 0, 64, "contain");
      expect(contain.height, id).toBeGreaterThan(shared.height);
    }
  });
});
