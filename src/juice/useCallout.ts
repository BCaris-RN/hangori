export type CompanionEvent = "meal" | "levelup" | "evolve" | "cantEat" | "duplicate";

export interface CalloutText {
  /** Speech bubble text, or null when the event has no bubble. */
  bubble: string | null;
  burst: string;
}

/** The exhaustive event-to-text table. */
export const CALLOUT_TEXT: Record<CompanionEvent, CalloutText> = {
  meal: { bubble: "Yum!", burst: "CHOMP!" },
  levelup: { bubble: "I feel stronger!", burst: "LEVEL UP!" },
  evolve: { bubble: null, burst: "EVOLVED!" },
  cantEat: { bubble: "I'm stuffed!", burst: "NOPE!" },
  duplicate: { bubble: "Already ate that one!", burst: "NOPE!" },
};

const listeners = new Set<(event: CompanionEvent) => void>();

export function subscribeCallouts(fn: (event: CompanionEvent) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function fire(event: CompanionEvent): void {
  for (const fn of listeners) fn(event);
}

/** Fire a Companion_Event. The CalloutHost decides whether to show anything. */
export function useCallout(): { fire(event: CompanionEvent): void } {
  return { fire };
}
