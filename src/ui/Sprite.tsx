import type { CompanionId } from "@/contracts/index";
import { COMPANIONS } from "@/domain/companions/roster";
import { imageBox, spriteUrl, type SpriteFit, type SpriteStage } from "./sprite-layout";
import { PUMPKIN_SIZE, pumpkinCells } from "./sprites";

export interface SpriteProps {
  id: CompanionId;
  /** 0 draws the unhatched egg. */
  stage: SpriteStage;
  halloween: boolean;
  /** Width and height of the box, in CSS pixels. */
  size?: number;
  /** "idle" bobs, "eat" chomps, "none" is still. */
  motion?: "idle" | "eat" | "none";
  /**
   * Off by default: each stage fills its own share of the box (60% for the egg up to 100%
   * at stage 4), so a companion visibly grows. "contain" fills the whole box with this one
   * frame instead (eggs in the picker).
   */
  fit?: Extract<SpriteFit, "contain">;
  className?: string;
}

const PUMPKIN = pumpkinCells();

/**
 * One companion at one stage. Draws /sprites/<id>/<stage>.png bottom-centred in a
 * size x size box. In the Halloween form it adds a purple glow and a floating
 * jack-o'-lantern beside the top-right corner of the drawn image (not on eggs). Two of its
 * three cells sit outside the image, so it is next to the companion and not on its face.
 */
export default function Sprite({
  id,
  stage,
  halloween,
  size = 96,
  motion = "idle",
  fit,
  className = "",
}: SpriteProps) {
  const box = imageBox(id, stage, size, fit ?? "stage");
  const label =
    stage === 0 ? `${COMPANIONS[id].name}'s egg` : `${COMPANIONS[id].name} the ${COMPANIONS[id].species}, stage ${stage}`;
  const classes = [
    "sprite",
    stage === 0 ? "sprite--egg" : `sprite--motion-${motion}`,
    halloween ? "sprite--halloween" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  // Whole pixels per pumpkin cell, so the three-cell art stays crisp at every size.
  const cell = Math.max(3, Math.round(size / 16));

  return (
    <span
      className={classes}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
      data-stage={stage}
      data-halloween={halloween}
    >
      {/* Exactly the size of the drawn image, so the pumpkin anchors to the image's corner. */}
      <span className="sprite__art" style={{ width: box.width, height: box.height }}>
        <img
          className="sprite__img"
          src={spriteUrl(id, stage)}
          alt=""
          width={box.width}
          height={box.height}
          draggable={false}
        />
        {halloween && stage > 0 && (
          <svg
            className="sprite__pumpkin"
            style={{ right: -2 * cell }}
            width={PUMPKIN_SIZE * cell}
            height={PUMPKIN_SIZE * cell}
            viewBox={`0 0 ${PUMPKIN_SIZE} ${PUMPKIN_SIZE}`}
            shapeRendering="crispEdges"
            aria-hidden="true"
          >
            {PUMPKIN.map((c) => (
              <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width={1} height={1} fill={c.fill} />
            ))}
          </svg>
        )}
      </span>
    </span>
  );
}
