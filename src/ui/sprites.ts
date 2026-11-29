/**
 * The floating jack-o'-lantern that sits on a companion's top-right corner in its
 * Halloween form. It is the only art still drawn in code: the companions themselves
 * are PNG sprites (see Sprite.tsx and sprite-manifest.json).
 *
 * A 3 by 3 pixel grid. Keys: s stem, u pumpkin, k carved face.
 */
export const PUMPKIN_SIZE = 3;

const PUMPKIN_ROWS: readonly string[] = [".s.", "uku", "uuu"];

export const PUMPKIN_COLORS: Readonly<Record<string, string>> = {
  s: "#3a7a2a",
  u: "#ff7a1a",
  k: "#1b1030",
};

export interface Cell {
  x: number;
  y: number;
  fill: string;
}

/** The filled cells of the pumpkin, with (0, 0) at its top-left corner. */
export function pumpkinCells(): Cell[] {
  const cells: Cell[] = [];
  PUMPKIN_ROWS.forEach((row, y) => {
    [...row].forEach((key, x) => {
      const fill = PUMPKIN_COLORS[key];
      if (key !== "." && fill) cells.push({ x, y, fill });
    });
  });
  return cells;
}
