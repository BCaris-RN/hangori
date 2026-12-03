import { useEffect, useRef, useState } from "react";
import Sprite from "@/ui/Sprite";
import "./Splash.css";

export interface SplashProps {
  onStart: () => void;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
}

/** Full-screen cold-start overlay. The start button is a real <button>, so Enter and Space work. */
export default function Splash({ onStart }: SplashProps) {
  const [reduced] = useState(prefersReducedMotion);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    button.current?.focus();
  }, []);

  return (
    <div className="splash" data-testid="splash" role="dialog" aria-modal="true" aria-label="Welcome to Hangori">
      <p className="splash__logo" aria-hidden="true">HANGORI</p>
      <Sprite id="hangori" stage={2} halloween={false} size={192} motion={reduced ? "none" : "idle"} />
      <p className="splash__hint">Tap to start</p>
      <button
        ref={button}
        type="button"
        className="btn btn--primary splash__start"
        data-testid="splash-start"
        onClick={onStart}
      >
        Start
      </button>
    </div>
  );
}
