/**
 * Tiny 12x12 pixel-art icons for the bottom nav, drawn in currentColor so the
 * active and muted nav colors apply. Replaces emoji, which render differently
 * on every phone and clash with the sprite art.
 */
const GRIDS = {
  pumpkin: [
    ".....##.....",
    "....##......",
    "..########..",
    ".##########.",
    "###.####.###",
    "##...##...##",
    "############",
    "####.##.####",
    "###......###",
    ".##########.",
    "..########..",
    "............",
  ],
  tag: [
    "....########",
    "...#########",
    "..######..##",
    ".#######..##",
    "############",
    "###########.",
    "##########..",
    ".########...",
    "..######....",
    "...####.....",
    "....##......",
    "............",
  ],
  receipt: [
    "..########..",
    "..#......#..",
    "..#.####.#..",
    "..#......#..",
    "..#.###..#..",
    "..#......#..",
    "..#.####.#..",
    "..#......#..",
    "..#..###.#..",
    "..#......#..",
    "..##.##.##..",
    "..#..#..#...",
  ],
  coin: [
    "...######...",
    "..#......#..",
    ".#...##...#.",
    "#...####...#",
    "#..##......#",
    "#...###....#",
    "#.....##...#",
    "#..####....#",
    ".#...##...#.",
    "..#......#..",
    "...######...",
    "............",
  ],
  gear: [
    ".....##.....",
    "..##.##.##..",
    "..########..",
    ".###....###.",
    "###......###",
    ".##......##.",
    ".##......##.",
    "###......###",
    ".###....###.",
    "..########..",
    "..##.##.##..",
    ".....##.....",
  ],
} as const;

export type PixelIconName = keyof typeof GRIDS;

/** One path made of horizontal runs, so each icon is a single DOM node. */
function toPath(grid: readonly string[]): string {
  let d = "";
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (row[x] === "#") {
        let end = x;
        while (end < row.length && row[end] === "#") end++;
        d += `M${x} ${y}h${end - x}v1h${x - end}z`;
        x = end;
      } else {
        x++;
      }
    }
  });
  return d;
}

const PATHS = Object.fromEntries(
  Object.entries(GRIDS).map(([name, grid]) => [name, toPath(grid)]),
) as Record<PixelIconName, string>;

export default function PixelIcon({ name, size = 24 }: { name: PixelIconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} fill="currentColor" />
    </svg>
  );
}
