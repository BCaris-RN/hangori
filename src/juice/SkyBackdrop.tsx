import { useEffect, useState } from "react";
import { useDeviceSettings } from "../app/deviceSettings";
import { moonPhaseFraction } from "./moonPhase";
import { resolveSky } from "./sky";
import "./SkyBackdrop.css";

const TICK_MS = 30_000;
const MOON_R = 20;

// Fixed star positions (percent of the viewport), so renders are stable.
const STARS: ReadonlyArray<readonly [number, number, number]> = [
  [12, 14, 0],
  [30, 6, 1],
  [52, 18, 2],
  [70, 10, 3],
  [22, 38, 4],
  [78, 44, 5],
  [42, 30, 6],
  [90, 26, 7],
];

/** 0 = pure day, 1 = pure night. */
function nightAmount(mode: "day" | "night", blendToOther: number): number {
  return mode === "night" ? 1 - blendToOther : blendToOther;
}

/**
 * Lit part of the moon as an SVG path in a (-R..R) box. Lit side is the right for a
 * waxing moon (fraction < 0.5). A waning moon is the same shape mirrored by the caller.
 */
export function moonLitPath(fraction: number, r: number = MOON_R): string {
  const g = fraction <= 0.5 ? fraction : 1 - fraction;
  const cos = Math.cos(2 * Math.PI * g);
  const rx = (r * Math.abs(cos)).toFixed(3);
  const sweep = cos > 0 ? 0 : 1;
  return `M 0 ${-r} A ${r} ${r} 0 0 1 0 ${r} A ${rx} ${r} 0 0 ${sweep} 0 ${-r} Z`;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

export default function Sky() {
  const [device] = useDeviceSettings();
  const reduced = usePrefersReducedMotion();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const { mode, blendToOther } = resolveSky(device.sky, now);
  const night = nightAmount(mode, blendToOther);
  const fraction = moonPhaseFraction(now);
  const waning = fraction > 0.5;

  return (
    <div className={`sky${reduced ? " sky--still" : ""}`} aria-hidden="true" data-testid="sky" data-sky-mode={mode}>
      <div className="sky__layer sky__day" />
      <div className="sky__layer sky__night" style={{ opacity: night }} />
      <div className="sky__layer sky__pattern" />
      <div className="sky__layer sky__stars" style={{ opacity: night }}>
        {STARS.map(([x, y, i]) => (
          <span key={i} className="sky__star" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.4}s` }} />
        ))}
      </div>
      <svg className="sky__body sky__sun" style={{ opacity: 1 - night }} viewBox="-30 -30 60 60" focusable="false" data-testid="sky-sun">
        <g className="sky__rays">
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="0" y1="-20" x2="0" y2="-27" transform={`rotate(${i * 45})`} />
          ))}
        </g>
        <circle r="14" />
      </svg>
      <svg
        className="sky__body sky__moon"
        style={{ opacity: night }}
        viewBox={`${-MOON_R - 2} ${-MOON_R - 2} ${MOON_R * 2 + 4} ${MOON_R * 2 + 4}`}
        focusable="false"
        data-testid="sky-moon"
        data-moon-fraction={fraction.toFixed(3)}
      >
        <circle className="sky__moon-dark" r={MOON_R} />
        <g transform={waning ? "scale(-1 1)" : undefined}>
          <path className="sky__moon-lit" d={moonLitPath(fraction)} />
        </g>
        <circle className="sky__moon-edge" r={MOON_R} />
      </svg>
    </div>
  );
}
