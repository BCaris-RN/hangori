# Design Document

## Overview

Receipt-capture adds a camera/photo path to the Feed screen that produces the same
`ReceiptExtraction` shape the sample receipts already produce, and feeds it through the
existing `evaluateMeal` → `MealLedger.submit` pipeline unchanged. The only genuinely new
piece of logic is a `TesseractExtractor`: an OCR + parsing adapter built from the proven
code in `spikes/receipts/extract.js`, running in the browser with `tesseract.js` instead
of the Node spike's `node-tesseract`-via-worker setup.

Everything downstream of "I have a `ReceiptExtraction`" already exists and is off-limits
(`src/domain/meals/evaluate.ts`, `ledger.ts`, `src/contracts/`). That boundary is what
keeps this feature small: the design is almost entirely about getting a trustworthy
`ReceiptExtraction` out of an image, and wiring the Feed screen's UI states (scanning,
low confidence, timeout, error) around a call that FeedScreen already knows how to
consume (`profile.feed` → `ledger.submit`).

## Architecture

```mermaid
flowchart TD
    FS[FeedScreen] -->|activates| SC[Scan_Control<br/>input type=file capture=environment]
    SC -->|File| SH[useReceiptScan hook]
    SH -->|decode + deskew| IMG[ImageBitmap/Canvas]
    IMG -->|recognize| TX[TesseractExtractor]
    TX -->|parse| PR[Receipt field parsers<br/>ported from spikes/receipts/extract.js]
    PR -->|ReceiptExtraction| SH
    SH -->|confidence >= min| FEED[profile.feed-equivalent submit path]
    SH -->|confidence < min| LOW[Low-confidence message]
    FEED --> EVAL[evaluateMeal — unchanged]
    EVAL --> LEDGER[MealLedger.submit — unchanged]

    SW[Service worker] -.cache-first.-> OCRA[OCR_Assets:<br/>worker, core wasm, eng.traineddata]
    TX -->|fetch via runtimeCaching| OCRA
```

- **New feature folder**: `src/features/receipt-scan/` holds the Scan_Control UI, the
  scan state machine hook, and the Read_Summary/retake/error views. `FeedScreen.tsx`
  imports and renders this feature's top-level component above the sample list and
  removes the "Camera scanning is not wired" `<p className="fineprint">` at the bottom of
  the screen (Req 1.1, 1.3, 1.4). `<ScanPanel>` mounts inside the existing
  `profile.ready && active` block, between the `feed-result` section and the "Feed {name}"
  samples section, so it is only reachable when a companion exists (same gate as samples).
- **Result panel, eat animation and evolution are reused, not duplicated**: `FeedScreen`
  keeps owning `shown` (`{ outcome: FeedOutcome; at: number }`), `evolution`, and the
  `feed-result` section with its `Sprite motion="eat"` remounted via `key={shown.at}`, plus
  `EvolutionOverlay` whose `onClose` clears `evolution` and `navigate("/")` to the
  Companion screen. The body of `tap()` after `profile.feed(...)` is factored into one
  `present(outcome)` function (`setShown({ outcome, at: Date.now() })`, then
  `setEvolution(outcome)` if `outcome.evolved`). `tap` calls `present`, and `ScanPanel`
  receives `onOutcome={present}` and `disabled={busy}`. A counted scan therefore plays the
  same header and `result__eat` animation, level-up chip, and evolution popup as a counted
  sample. Sample cards, `whenLabel`, `profile.sampleEpochMs`, and `sample.build(epochMs)` are
  untouched (Req 1.3, 2.4).
- **New domain folder**: `src/domain/receipts/` holds the `ReceiptExtractor` interface,
  `SampleExtractor`, `TesseractExtractor`, the image-decode/deskew helpers, and the field
  parsers. This mirrors the `src/domain/meals/` and `src/domain/companions/` pattern:
  plain TypeScript, no React, fast to unit-test, and it does not touch `evaluate.ts` or
  `ledger.ts` — it only produces values that satisfy `ReceiptExtractionSchema` (Req 2.1–2.4,
  9.1–9.3, 9.5).
- **Submission path reuse**: rather than duplicating ledger-submission logic, the
  receipt-scan feature calls the same `ledger.submit(extraction, nowMs, { companionId,
  savedCents })` used by `ProfileProvider.feed`. Concretely, `ProfileProvider`
  (`src/app/ProfileProvider.tsx`) gains one more method,
  `feedExtraction(extraction: ReceiptExtraction): Promise<FeedOutcome>`, that factors out the
  shared tail of today's `feed(sampleId)`: read the snapshot and `activeId`, compute
  `nearest` via `nearestMeal` before submitting, look up the deal from `extraction.dealId`,
  `ledger.submit`, `refresh()`, and return `{ ...result, sampleId, nearest }`. `feed(sampleId)`
  keeps its sample lookup and `sample.build(sampleEpochMs ?? nowMs)`, then delegates to
  `feedExtraction`, so sample behavior is unchanged. `FeedOutcome.sampleId` becomes
  `string | null` (null for scans) so scans return the exact `FeedOutcome` that
  `FeedScreen` already passes to `setShown`/`setEvolution`; `FeedScreen` does not read
  `sampleId`, so no other call site changes. This keeps "submit to the Meal_Evaluator and
  the Ledger" as one code path for both adapters (Req 2.4, 9.1). `ProfileProvider` is in
  `src/app/`, outside the no-edit list.
- **Service worker**: `vite-plugin-pwa`'s `generateSW` strategy is configured with
  `workbox.runtimeCaching` for the OCR asset origin/path, using `CacheFirst`. The existing
  `globPatterns` precache list is left as-is except that OCR assets are placed outside
  `public/` precache scope (see Data Models) so they are never swept into the install-time
  precache (Req 7.3, 7.4).

## Components and Interfaces

### `ReceiptExtractor` (src/domain/receipts/extractor.ts)

```ts
export interface ExtractorResult {
  extraction: ReceiptExtraction; // satisfies ReceiptExtractionSchema from contracts
}

export interface ReceiptExtractor {
  extract(input: ExtractorInput, opts: { signal: AbortSignal; timeoutMs: number }): Promise<ExtractorResult>;
}

export type ExtractorInput = { kind: "sample"; sampleId: string } | { kind: "image"; blob: Blob };
```

Both adapters implement this one interface (Req 2.1, 2.3):

- **`SampleExtractor`**: wraps `findSample(id).build(epochMs)` from `src/app/demo/samples.ts`
  (unchanged) and resolves immediately. Produces byte-identical results to today's
  pre-feature behavior (Req 2.2).
- **`TesseractExtractor`**: the new adapter, detailed below.

### `TesseractExtractor` (src/domain/receipts/tesseractExtractor.ts)

Ports the parsing logic in `spikes/receipts/extract.js` 1:1 (same regexes for merchant,
purchase time, total, receipt ID; same normalization), satisfying Req 3.3. Responsibilities:

1. **Decode** the `Blob` via `createImageBitmap` (falls back to `<img>` + canvas for Safari).
   Decode failure → rejects with a typed `ExtractorError { kind: "decode" }` (Req 6.2).
2. **Deskew**: compute a skew angle with a lightweight projection-profile estimate on a
   downscaled grayscale copy, then rotate the full-resolution canvas by `-angle` before
   OCR. This is the one genuinely new piece of logic versus the spike (the spike's
   synthetic images don't need deskewing at read time — the tilt is baked into the golden
   PNGs). Deskew is always attempted; R014 (tilted) exercises it but is scored like any
   other receipt toward the 17-of-20 bar, with no separate must-pass (Req 3.2).
3. **Recognize**: a shared, lazily-created `tesseract.js` worker (`createWorker("eng", 1,
   { workerPath, corePath, langPath })` pointed at same-origin paths — see Data Models)
   runs `worker.recognize(canvas)`. Wrapped in `Promise.race` against a 15s timer
   (`Read_Timeout`); on timeout the in-flight recognize is abandoned (the worker is
   terminated and recreated lazily on next use) and the call rejects with
   `ExtractorError { kind: "timeout" }` (Req 6.1).
4. **Parse**: the four field parsers (`parseMerchant`, `parsePurchaseTime`, `parseTotal`,
   `parseReceiptId`) from the spike, ported as pure functions taking the OCR text and
   returning the same shapes. `parsePurchaseTime`'s output string is converted to
   `purchasedAtMs` via `Date.parse`-equivalent logic already proven in the spike's
   `timeMatch`.
5. **Confidence**: tesseract.js returns a mean confidence (0–100) on `data.confidence`;
   normalized to 0–1. The TesseractExtractor additionally forces confidence below
   `Min_Confidence` whenever `merchantName` or `totalCents` parses to `null` (Req 5.3),
   matching Req 5.3's requirement independent of what tesseract.js reports — this check
   lives in the extractor, not in `evaluateMeal`, because `evaluateMeal` is off-limits and
   already independently enforces the same null-check at its own low-confidence step
   (Req 5.3's extractor-side guarantee is a belt-and-suspenders match to evaluate.ts's
   existing behavior, not a replacement for it).
6. **MerchantCategory**: the spike has no category signal. The TesseractExtractor looks
   the normalized merchant name up against the same synthetic restaurant list used by
   `fixtures/deals.json` / `spikeReceipts` (food merchants); no match → `"unknown"`,
   which `evaluateMeal` already sends to review. This keeps category inference out of
   `evaluate.ts` while still exercising its existing `unknown_category` branch for any
   merchant name the OCR reads that isn't in the synthetic fixture universe.
7. **Fields set unconditionally**: `source: "tesseract"`, `itemCount: 0` (the spike does
   not reliably parse line items and no requirement needs it), `dealId: null` (real scans
   are never deal-linked in this build — no deal-matching requirement exists for Req 3/4).

### `useReceiptScan` hook (src/features/receipt-scan/useReceiptScan.ts)

A state machine with states `idle | reading | summary | low_confidence | error | timeout`,
driving the UI described in Requirements 1, 4, 5, 6:

- `idle → reading`: user picks a file via the Scan_Control.
- `reading → summary`: extractor resolves with confidence ≥ `Min_Confidence`; the hook
  immediately calls `profile.feedExtraction(extraction)` (Req 4.3) and passes the returned
  `FeedOutcome` to the `onOutcome` callback (FeedScreen's `present`). The hook keeps only the
  Read_Summary fields (place, date/time, total) for `ScanPanel`; FeedScreen's `feed-result`
  panel shows the counted/XP view, eat animation, evolution popup, or the plain-words
  rejection reason (Req 4.4). `describe()` is reused as-is, since scans produce the same
  `decision.reasonCode` values.
- `reading → low_confidence`: confidence < `Min_Confidence` — ledger/XP/savings are never
  touched (Req 5.1, 5.2) because `feedExtraction` is simply not called.
- `reading → timeout` / `reading → error`: extractor rejects with `{kind: "timeout"}` /
  `{kind: "decode"}` / `{kind: "load"}` (OCR asset fetch failure) — ledger untouched
  (Req 6.4).
- any terminal state `→ idle`: retake/retry button re-opens the Scan_Control (Req 4.5, 6.5).
- On leaving `reading` (success, failure, or unmount), the hook revokes any object URL and
  drops the `Blob`/`ImageBitmap` references so nothing but the extraction fields survives
  (Req 8.1, 8.4).

### `ScanPanel` component (src/features/receipt-scan/ScanPanel.tsx)

Renders the Scan_Control (`<input type="file" accept="image/*" capture="environment"
data-testid="scan-control">`) plus whichever of {progress, Read_Summary, low-confidence
message, timeout message, decode-error message} state applies, each with its own
`data-testid` so Playwright (Req 10.2) and the golden/unit tests can target them. Rendered
read-only — no inputs in the Read_Summary (Req 4.2). Gated by the Settings toggle:
`FeedScreen` only mounts `<ScanPanel>` when `settings.scanEnabled` is true; otherwise it
renders nothing and the sample list is unchanged (Req 10.4, 10.5).

### Settings toggle

`SettingsScreen.tsx` gains one checkbox, "Experimental: scan a real receipt," backed by a
new `scanEnabled` boolean in the existing profile meta store (same pattern as the current
`halloween` toggle — `ledger`'s meta already holds boolean UI flags, so this adds one more
field to that same object rather than a new store). Defaulting is decided by the golden
test result at build/release time per Req 10.4: if the golden test is green, default
`true`; the toggle still lets a judge turn scanning off. This is a one-field addition to
`ProfileMeta`, which lives in `src/domain/meals/store.ts`, not in `src/contracts/`, so it
is in scope to change (`store.ts` is Hangori-internal persistence shape, not a shared
contract).

## Data Models

No changes to `src/contracts/`. The feature produces values of the existing
`ReceiptExtraction` type; no new shared type is needed.

**New local types** (`src/domain/receipts/`):

```ts
export type ExtractorErrorKind = "decode" | "timeout" | "load";
export class ExtractorError extends Error {
  constructor(public readonly kind: ExtractorErrorKind, message: string) { super(message); }
}
```

**OCR asset layout**: `tesseract.js` needs three same-origin files — the worker script,
the core wasm/js bundle, and `eng.traineddata`. These are copied (via a small `postbuild`
step or a `vite-plugin-static-copy` entry — whichever already-approved tool is simplest;
no new package needed since `tesseract.js`'s own `node_modules/tesseract.js-core` and
`node_modules/tesseract.js/dist/worker.min.js` are copyable at build time) into
`public/ocr/` (`worker.min.js`, `tesseract-core-simd.wasm(.js)`, `eng.traineddata`), served
from the app's own origin (Req 7.1) and never fetched from a CDN by pointing
`createWorker`'s `workerPath`/`corePath`/`langPath` options at `/ocr/...` explicitly
(Req 7.2).

**Precache exclusion + runtime cache** (`vite.config.ts`): `public/ocr/**` is excluded from
`workbox.globPatterns`'s precache sweep (e.g. by moving these three files out of `public/`
into a sibling `ocr-assets/` directory served via a dedicated static route, or by adding a
`globIgnores: ["ocr/**"]` entry) so they are not fetched at install time (Req 7.4), and a
`runtimeCaching` rule matches `/ocr/` requests with `handler: "CacheFirst"` and a named
cache (`ocr-assets-v1`) (Req 7.3). Because `CacheFirst` answers from cache once populated,
the first scan is online-required to warm the cache, and every scan after that — including
offline — reads from `Asset_Cache` (Req 7.5).

**Ledger/meta**: one new boolean field on the existing meta object persisted by
`src/domain/meals/store.ts` (`scanEnabled: boolean`, default per Req 10.4's golden-test
outcome). No migration concerns beyond the existing meta-shape versioning already in that
store, since it already tolerates added optional-with-default fields (same as `halloween`
was presumably added).

## Correctness Properties

This feature is UI wiring, an OCR/parsing adapter, and a service-worker caching rule — not
a pure transformation with a wide, meaningfully-varying input space that's cheap to test
with 100+ generated cases. The core domain logic that *would* be PBT-eligible
(`evaluateMeal`'s rule ordering, fingerprinting) is explicitly out of scope for this
feature and already has property coverage from the `meal-rules` spec. What's new here is:

- Field parsing regexes ported verbatim from the spike (already validated against the
  Golden_Set by the spike itself — Req 3.4, 3.5, 10.1) — these are best exercised with the
  fixed Golden_Set, not randomized inputs, because "correct" is defined by the 20 fixed
  ground-truth receipts, not by a universal property over arbitrary text.
- UI state transitions (`idle → reading → summary/low_confidence/error/timeout → idle`) —
  example-based tests per transition are the right tool; there's no numeric or structural
  input space to randomize over.
- Service-worker caching behavior — infrastructure/configuration, explicitly out of PBT
  scope per the workflow's own guidance.

So this section is intentionally omitted. Testing Strategy below lists unit and
integration tests instead.

## Error Handling

| Condition | Where caught | User-visible result | Ledger/XP/savings |
|---|---|---|---|
| Unsupported/corrupt image file | `TesseractExtractor.extract` decode step | Visible error message + retry (Req 6.2) | Unchanged |
| OCR asset fetch fails (offline on first use, or 404) | `createWorker` rejection | Visible error message + retry (Req 6.3) | Unchanged |
| Recognition exceeds 15s | Race against timer in `extract` | Timeout message + retry (Req 6.1) | Unchanged |
| Confidence below `Min_Confidence`, or merchant/total missing | `useReceiptScan` after `extract` resolves | "Hangori couldn't read this one" + retake (Req 5.1) | Unchanged (Req 5.2) |
| Confidence ≥ `Min_Confidence` but `evaluateMeal` rejects/reviews | `evaluateMeal` return value (unchanged) | Plain-words reason from `decision.reason` (Req 4.4) | Unchanged except as `evaluateMeal` already dictates |
| Confidence ≥ `Min_Confidence` and counted | `evaluateMeal` + `ledger.submit` (unchanged) | Read_Summary + FeedScreen's existing result panel, eat animation, and evolution overlay (to Companion) | Updated normally |

All five error/edge paths funnel through the same `idle` reset so retry always re-arms the
Scan_Control (Req 6.5), and all of them run the same cleanup (revoke object URL, drop
Blob/ImageBitmap) before leaving the `reading` state (Req 8.1).

## Testing Strategy

**Unit tests** (`src/domain/receipts/*.test.ts`, Vitest):

- Field parsers (`parseMerchant`, `parsePurchaseTime`, `parseTotal`, `parseReceiptId`):
  one example per distinct format already covered in the spike (named-month, numeric,
  ISO date; total-label variants; receipt-ID prefixes), ported from the spike's own
  scoring fixtures.
- `SampleExtractor`: asserts its output for a given sample ID is deep-equal to what
  `findSample(id).build(epochMs)` produced before this feature (Req 2.2) — a snapshot/
  example test, not a property test, since it's checking against one fixed prior behavior.
- `ExtractorError` paths: decode failure on a non-image Blob, timeout via a fake clock /
  injected delay, confidence-forcing on null merchant/total (Req 5.3).
- `ProfileProvider.feedExtraction`: unit test with an injected in-memory ledger verifying
  it calls `ledger.submit` with the right args, triggers `refresh`, and returns a
  `FeedOutcome` (including `nearest`, `sampleId: null`); plus a check that `feed(sampleId)`
  still returns the same outcome as before, mirroring existing `feed()` tests.

**Golden test** (`src/domain/receipts/tesseractExtractor.golden.test.ts`, Req 10.1):
Runs all 20 images in `spikes/receipts/output/` through `TesseractExtractor`, reusing the
spike's own ground truth (`spikes/receipts/receipts.js`) and scoring functions
(`merchantMatch`, `timeMatch`, `totalMatch`, `receiptIdMatch` — ported into the test file
or imported directly since they're plain functions with no Node-only dependencies).
Asserts `allCorrect >= 17` of 20, with R014 (`tilted-receipt`) counted like any other
receipt and no separate R014 assertion (Req 3.4). This test requires a Node-capable tesseract.js worker path
(`tesseract.js-core`'s node build) rather than the browser worker build — same library,
different entry point, matching how the spike already runs it under Vitest's Node-based
test runner.

**Component/integration tests** (Vitest + Testing Library, `src/features/receipt-scan/`):
example-based tests for each `useReceiptScan` transition (Req 1.5, 4.1–4.5, 5.1–5.2,
6.1–6.5, 8.1), using a mocked `ReceiptExtractor` so these don't depend on real OCR timing.
Verifies the Settings-toggle gating (Req 10.4–10.5) by rendering `FeedScreen` with
`scanEnabled` true/false. Also verifies, with a mocked extractor, that a counted scan
renders `feed-result` with the `result__eat` sprite and `feed-xp`, that an evolving scan
opens `EvolutionOverlay` and closing it navigates to `/`, and that sample taps still behave
identically.

**Acceptance tests** (`tests/acceptance/`, not edited, only observed): any new acceptance
test needed for Req 9.1–9.3 (same rule order/outcomes, duplicate rejection, XP independent
of total/confidence) is added as a *new file* under `tests/acceptance/`, not an edit to an
existing one, and drives the extractor interface directly with synthetic
`ReceiptExtraction` values — it does not need real OCR to prove `evaluateMeal`'s behavior
is unchanged, since `evaluateMeal` itself is untouched.

**Playwright e2e** (`e2e/`, Req 10.2): one new spec uploads a Golden_Set image file via the
Scan_Control's `<input type="file">` (Playwright's `setInputFiles`, no real camera needed)
and asserts the Feed screen reaches the counted-meal result panel (`data-testid=
"feed-result"` with `data-outcome="counted"`), reusing the existing demo-walk pattern.

**Why no property-based tests**: see Correctness Properties above — this feature has no
pure, wide-input-space transformation of its own; its one adapter's correctness is judged
against a fixed, curated Golden_Set rather than a universal property, and its UI/caching
logic is state-transition and infrastructure testing respectively.
