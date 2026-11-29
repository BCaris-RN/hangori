import type { CompanionId } from "@/contracts/index";
import manifest from "./sprite-manifest.json";

/** 0 is the unhatched egg, 1 to 4 are the evolution stages. */
export type SpriteStage = 0 | 1 | 2 | 3 | 4;

/**
 * How a sprite is scaled into its size x size box.
 * - "stage": each stage fits inside its own share of the box (see STAGE_FILL), so a
 *   companion visibly grows from the egg to stage 4 and nothing is tiny.
 * - "contain": this one frame fills the whole box, whatever its stage (100%). Used for
 *   eggs in the picker.
 */
export type SpriteFit = "stage" | "contain";

/** Share of the box, per stage 0 to 4, that the longer side of a frame may fill. */
export const STAGE_FILL: Readonly<Record<SpriteStage, number>> = {
  0: 0.6,
  1: 0.7,
  2: 0.8,
  3: 0.9,
  4: 1,
};

interface Frame {
  stage: number;
  w: number;
  h: number;
}

interface Sheet {
  frames: Frame[];
}

const sheets = manifest.companions as Record<CompanionId, Sheet>;

export function frameFor(id: CompanionId, stage: SpriteStage): Frame {
  const frame = sheets[id]?.frames.find((f) => f.stage === stage);
  if (!frame) throw new Error(`No sprite frame for ${id} at stage ${stage}`);
  return frame;
}

export function spriteUrl(id: CompanionId, stage: SpriteStage): string {
  return `/sprites/${id}/${stage}.png`;
}

/**
 * The on-screen size of the image, in CSS pixels. The frame is fitted ("contain") inside
 * a square of the stage's share of the box, with its aspect ratio kept. The caller draws
 * it bottom-centred in the box.
 */
export function imageBox(
  id: CompanionId,
  stage: SpriteStage,
  size: number,
  fit: SpriteFit = "stage",
): { width: number; height: number } {
  const { w, h } = frameFor(id, stage);
  const side = size * (fit === "contain" ? 1 : STAGE_FILL[stage]);
  const scale = side / Math.max(w, h);
  return { width: Math.round(w * scale), height: Math.round(h * scale) };
}
