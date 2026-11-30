import { useEffect, useRef, useState } from "react";
import { useDeviceSettings } from "../app/deviceSettings";
import { CALLOUT_TEXT, subscribeCallouts } from "./useCallout";
import "./CalloutHost.css";

/** Display time for each callout. Requirement 8.4 caps this at 2.5 seconds. */
export const CALLOUT_MS = 2400;

interface Shown {
  id: number;
  text: string;
}

/**
 * Comic-skin speech bubble and burst. Both are fixed, ignore pointer events, and
 * never take focus. Text sits in a polite live region so screen readers hear it.
 */
export default function CalloutHost() {
  const [{ skin }] = useDeviceSettings();
  const comic = skin === "comic";
  const [bubble, setBubble] = useState<Shown | null>(null);
  const [burst, setBurst] = useState<Shown | null>(null);
  const nextId = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    if (!comic) {
      setBubble(null);
      setBurst(null);
      return;
    }
    const unsubscribe = subscribeCallouts((event) => {
      const text = CALLOUT_TEXT[event];
      const id = ++nextId.current;
      // Replace any callout still showing, so at most one bubble and one burst exist.
      setBubble(text.bubble === null ? null : { id, text: text.bubble });
      setBurst({ id, text: text.burst });
      timers.current.push(
        window.setTimeout(() => {
          setBubble((b) => (b && b.id === id ? null : b));
          setBurst((b) => (b && b.id === id ? null : b));
        }, CALLOUT_MS),
      );
    });
    return () => {
      unsubscribe();
      for (const t of timers.current) window.clearTimeout(t);
      timers.current = [];
    };
  }, [comic]);

  if (!comic) return null;

  return (
    <div className="callouts" aria-live="polite" aria-atomic="false" data-testid="callouts">
      {bubble && (
        <div key={`b${bubble.id}`} className="callout callout--bubble" data-testid="callout-bubble">
          {bubble.text}
        </div>
      )}
      {burst && (
        <div key={`x${burst.id}`} className="callout callout--burst" data-testid="callout-burst">
          {burst.text}
        </div>
      )}
    </div>
  );
}
