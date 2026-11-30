// Field parsers ported from spikes/receipts/extract.js (same regexes and normalization).
// Pure functions over OCR text. No React or Vite imports.

/** First substantial line of the OCR text, stripped to letters, digits, space, & ' -. */
export function parseMerchant(text: string): string | null {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return null;
  const line = lines.find((l) => l.length > 3) ?? lines[0];
  return line.replace(/[^a-zA-Z0-9 &'-]/g, "").trim() || null;
}

/** Purchase time as the matched text (named-month, numeric, or ISO), or null. */
export function parsePurchaseTime(text: string): string | null {
  const named = text.match(
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s*\d{4}(?:,?\s+[\dOo]{1,2}:[\dOo]{2}\s*(?:AM|PM))?/i,
  );
  if (named) {
    return named[0]
      .replace(/,(\s*[\dOo]{1,2}:[\dOo]{2})/, "$1")
      .replace(/\s+/g, " ")
      .trim();
  }

  const numeric = text.match(
    /\b\d{1,2}\/\d{1,2}\/\d{4}(?:\s+\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)?/i,
  );
  if (numeric) return numeric[0].trim();

  const iso = text.match(/\b\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2})?/);
  if (iso) return iso[0].trim();

  return null;
}

const AMOUNT = /\$?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2}))/;

/** Total in dollars (the spike's shape), or null. Use dollarsToCents for cents. */
export function parseTotal(text: string): number | null {
  const lines = text.split("\n").map((l) => l.trim());
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (
      /(?<![a-z])total(?!\s*(items|qty|count|pieces|pcs))/i.test(l) &&
      !/sub\s*total|service|delivery|tip/i.test(l)
    ) {
      const m = l.match(AMOUNT);
      if (m) return parseFloat(m[1].replace(/,/g, ""));
      if (i + 1 < lines.length) {
        const m2 = lines[i + 1].match(AMOUNT);
        if (m2) return parseFloat(m2[1].replace(/,/g, ""));
      }
    }
  }
  const all = [...text.matchAll(/\$?\s*(\d{1,3}(?:,\d{3})*\.\d{2})/g)].map((m) =>
    parseFloat(m[1].replace(/,/g, "")),
  );
  return all.length ? Math.max(...all) : null;
}

/** Receipt ID uppercased with non-alphanumerics removed, or null. */
export function parseReceiptId(text: string): string | null {
  const m = text.match(
    /(?:Receipt\s*#|Order\s*#|Ref\s*#|Invoice\s*#)\s*([A-Za-z0-9]{6,})/i,
  );
  if (!m) return null;
  return m[1].toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Convert a parsed purchase-time string to epoch ms (local time), or null. */
export function toPurchasedAtMs(time: string | null): number | null {
  if (!time) return null;
  // Spike's timeMatch normalization, limited to the time digits so "Nov" stays intact.
  let s = time
    .replace(/,(\s*[\dOo]{1,2}:[\dOo]{2})/, "$1")
    .replace(/([\dOo]{1,2}):([\dOo]{2})/, (_m, h: string, mm: string) =>
      `${h.replace(/[Oo]/g, "0")}:${mm.replace(/[Oo]/g, "0")}`,
    );
  // Date-only ISO would parse as UTC; force local midnight like the other formats.
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += "T00:00";
  const ms = new Date(s).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** Dollars to integer cents, or null. */
export function dollarsToCents(dollars: number | null): number | null {
  return dollars === null ? null : Math.round(dollars * 100);
}
