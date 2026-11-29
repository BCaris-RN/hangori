import { describe, it, expect } from "vitest";
import { PUMPKIN_COLORS, PUMPKIN_SIZE, pumpkinCells } from "./sprites";

describe("pumpkin overlay", () => {
  const cells = pumpkinCells();

  it("is a 3 by 3 grid with every cell inside it", () => {
    expect(PUMPKIN_SIZE).toBe(3);
    for (const c of cells) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x).toBeLessThan(PUMPKIN_SIZE);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeLessThan(PUMPKIN_SIZE);
    }
  });

  it("has a stem on top, a pumpkin body and a carved face, and no gaps in the body", () => {
    const at = (x: number, y: number) => cells.find((c) => c.x === x && c.y === y)?.fill;
    expect(at(1, 0)).toBe(PUMPKIN_COLORS.s);
    expect(at(0, 0)).toBeUndefined();
    expect(at(2, 0)).toBeUndefined();
    expect(at(1, 1)).toBe(PUMPKIN_COLORS.k);
    for (const [x, y] of [[0, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) expect(at(x, y)).toBe(PUMPKIN_COLORS.u);
    expect(cells).toHaveLength(7);
  });

  it("is left-right symmetric", () => {
    for (const c of cells) {
      const mirror = cells.find((m) => m.y === c.y && m.x === PUMPKIN_SIZE - 1 - c.x);
      expect(mirror?.fill, `row ${c.y}`).toBe(c.fill);
    }
  });

  it("uses only hex colours, with no duplicate cells", () => {
    for (const fill of Object.values(PUMPKIN_COLORS)) expect(fill).toMatch(/^#[0-9a-f]{6}$/);
    expect(new Set(cells.map((c) => `${c.x},${c.y}`)).size).toBe(cells.length);
  });
});
