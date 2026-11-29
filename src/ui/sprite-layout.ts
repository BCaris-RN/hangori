import type { CompanionId } from "@/contracts/index";
import manifest from "./sprite-manifest.json";

/** 0 is the unhatched egg, 1 to 4 are the evolution stages. */
export type SpriteStage = 0 | 1 | 2 | 3 | 4;

/**
 * How a sprite is scaled into its size x size box.
 * - "canvas": every stage of a companion shares one scale (box size / the companion's
 *   biggest frame), so the sprite visibly grows stage to stage.
 * - "contain": this one frame fills the box, whatever its stage. Used for eggs in the picker.
 */
export type SpriteFit = "canvas" | "contain";

interface Frame {
  stage: number;
  w: number;
  h: number;
}

interface Sheet {
  canvas: number;
  frames: Frame[];
}

const sheets = manifest.companions as Record<CompanionId, Sheet>;

export function frameFor(id: CompanionId, stage: SpriteStage): Frame & { canvas: number } {
  const sheet = sheets[id];
  const frame = sheet?.frames.find((f) => f.stage === stage);
  if (!sheet || !frame) throw new Error(`No sprite frame for ${id} at stage ${stage}`);
  return { ...frame, canvas: sheet.canvas };
}

export function spriteUrl(id: CompanionId, stage: SpriteStage): string {
  return `/sprites/${id}/${stage}.png`;
}

/** The on-screen size of the image, in CSS pixels. It is drawn bottom-centred in the box. */
export function imageBox(
  id: CompanionId,
  stage: SpriteStage,
  size: number,
  fit: SpriteFit = "canvas",
): { width: number; height: number } {
  const { w, h, canvas } = frameFor(id, stage);
  const scale = fit === "contain" ? size / Math.max(w, h) : size / canvas;
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}
