import type { CountedMeal } from "@/contracts/index";

export interface NearestMeal {
  /** Distance in milliseconds between the receipt and the closest counted meal. */
  gapMs: number;
  /** True when that meal came first, so the receipt is the later of the two. */
  receiptIsAfter: boolean;
}

/**
 * The counted meal closest in time to a receipt, for explaining a "too soon" result in
 * plain words. Returns null when there are no counted meals. A tie goes to the earlier meal.
 */
export function nearestMeal(purchasedAtMs: number, meals: CountedMeal[]): NearestMeal | null {
  let best: NearestMeal | null = null;
  let bestAt = 0;
  for (const meal of meals) {
    const gapMs = Math.abs(purchasedAtMs - meal.purchasedAtMs);
    const closer = best === null || gapMs < best.gapMs || (gapMs === best.gapMs && meal.purchasedAtMs < bestAt);
    if (closer) {
      best = { gapMs, receiptIsAfter: purchasedAtMs >= meal.purchasedAtMs };
      bestAt = meal.purchasedAtMs;
    }
  }
  return best;
}
