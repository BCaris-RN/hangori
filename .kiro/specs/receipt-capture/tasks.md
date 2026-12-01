# Implementation Plan: Receipt Capture

## Overview

Add on-device receipt scanning to the Feed screen. A new `ReceiptExtractor` interface has two adapters: `SampleExtractor` (wraps the existing sample receipts) and `TesseractExtractor` (tesseract.js plus parsers ported from `spikes/receipts/extract.js`). Both feed the unchanged `evaluateMeal` and `MealLedger.submit` through one new `ProfileProvider.feedExtraction` method. The UI lives in `src/features/receipt-scan/`. OCR assets are served from the app's origin and cached at runtime with CacheFirst.

Sprint mode: individual tasks do not run `npm run verify`. It runs once, in task 8.2. The golden test run in task 6.2 is the one earlier check, because it gates the feature.

Language: TypeScript (the design uses TypeScript throughout).

Steering and spec files used: `.kiro/steering/hangori-rules.md`, `.kiro/steering/tech.md`, `.kiro/steering/structure.md`, `.kiro/steering/product.md`, `AGENTS.md`, `docs/brief.md`, `docs/speed.yml`, `.kiro/specs/receipt-capture/requirements.md`, `.kiro/specs/receipt-capture/design.md`.

Branch note: `slice/receipt-capture` was reset to `origin/main` after the judge-fixes merge, so this work builds on the judge-fixes behavior (sample purchase times, eat animation, evolution overlay).

Off-limits (do not modify): `src/domain/meals/evaluate.ts`, `src/domain/meals/ledger.ts`, `src/contracts/`, `tests/acceptance/` existing files. Do not edit existing acceptance tests; new acceptance files are allowed.

## Tasks

- [x] 1. Dependency and OCR asset setup
  - [x] 1.1 Add the `tesseract.js` package
    - Confirm `tesseract.js` is in `approved_packages` in `docs/speed.yml`, then add it with `npm install tesseract.js`
    - Add no other package (no `vite-plugin-static-copy` or similar)
    - _Requirements: 9.6_

  - [x] 1.2 Serve OCR assets same-origin, exclude them from precache, and cache them at runtime
    - In `vite.config.ts`, copy `worker.min.js`, the `tesseract.js-core` files, and `eng.traineddata` into an `ocr/` output path served from the app's own origin, using plain Vite config or a small inline plugin with no new package
    - Add `globIgnores` for `ocr/**` so the files are not precached
    - Add a `workbox.runtimeCaching` rule matching `/ocr/` with `handler: "CacheFirst"` and cache name `ocr-assets-v1`
    - Brandon approved this `vite.config.ts` edit, limited to the OCR asset copy, the precache exclusion, and the runtime cache rule. Change nothing else in the build config, and list the edit in the final summary
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

- [x] 2. Extractor interface, sample adapter, and field parsers
  - [x] 2.1 Create the `ReceiptExtractor` interface, `ExtractorError`, and `SampleExtractor`
    - In `src/domain/receipts/extractor.ts`, define `ExtractorInput`, `ExtractorResult`, `ReceiptExtractor`, `ExtractorErrorKind` (`decode | timeout | load`), and `ExtractorError`
    - In `src/domain/receipts/sampleExtractor.ts`, wrap `findSample(id).build(epochMs)` from `src/app/demo/samples.ts` (unchanged) and resolve immediately with an identical result
    - Plain TypeScript only, with no React or Vite imports
    - _Requirements: 2.1, 2.2, 2.3_

  - [x] 2.2 Port the field parsers from the spike
    - In `src/domain/receipts/parsers.ts`, port `parseMerchant`, `parsePurchaseTime`, `parseTotal`, and `parseReceiptId` from `spikes/receipts/extract.js` as pure functions with the same regexes and normalization
    - Convert the parsed time to `purchasedAtMs` using the spike's `timeMatch` logic
    - _Requirements: 3.1, 3.3_

  - [x] 2.3 Write unit tests for `SampleExtractor` and the parsers
    - `SampleExtractor`: for each sample ID, assert its result deep-equals `findSample(id).build(epochMs)`
    - Parsers: one example per format covered by the spike (named-month, numeric, and ISO dates; total-label variants; receipt-ID prefixes; null results)
    - _Requirements: 2.2, 3.1_

- [x] 3. TesseractExtractor
  - [x] 3.1 Implement image decode and deskew helpers
    - In `src/domain/receipts/image.ts`, decode a `Blob` with `createImageBitmap`, falling back to `<img>` plus canvas
    - Estimate skew with a projection-profile method on a downscaled grayscale copy, then rotate the full-resolution canvas by the negative angle
    - Throw `ExtractorError("decode", ...)` when the blob cannot be decoded
    - _Requirements: 3.2, 3.5, 6.2_

  - [x] 3.2 Implement `TesseractExtractor`
    - In `src/domain/receipts/tesseractExtractor.ts`, implement `ReceiptExtractor` with a lazily created shared worker using `createWorker("eng", 1, { workerPath, corePath, langPath })` pointed at same-origin `/ocr/...` paths
    - Race `recognize` against a 15 second Read_Timeout. On timeout, terminate the worker, recreate it lazily next time, and throw `ExtractorError("timeout", ...)`. Map asset load failures to `ExtractorError("load", ...)`
    - Parse fields with the ported parsers. Normalize tesseract's 0-100 confidence to 0-1. Force confidence below `minExtractionConfidence` when `merchantName` or `totalCents` is null
    - Set `merchantCategory` by matching the normalized merchant against the synthetic restaurant list from `fixtures/deals.json` and the spike receipts, else `"unknown"`. Set `source: "tesseract"`, `itemCount: 0`, `dealId: null`
    - Return values that satisfy `ReceiptExtractionSchema` without touching `src/contracts/`
    - Keep image data in memory only. Persist nothing to IndexedDB, Cache Storage, or local storage, and send nothing off the device
    - _Requirements: 3.1, 3.3, 3.6, 5.3, 6.1, 6.3, 7.2, 8.2, 8.3, 9.3, 9.6_

  - [x] 3.3 Write unit tests for `TesseractExtractor` error and confidence paths
    - Decode failure on a non-image Blob throws kind `decode`
    - Timeout using an injected delay or fake clock throws kind `timeout` and the worker is recreated on the next call
    - Asset load failure throws kind `load`
    - Null merchant or null total forces confidence below `minExtractionConfidence`
    - Unknown merchant yields category `"unknown"`
    - Result passes `ReceiptExtractionSchema`
    - _Requirements: 3.6, 5.3, 6.1, 6.2, 6.3_

- [x] 4. Settings toggle and shared submit path
  - [x] 4.1 Add the `scanEnabled` setting and the Settings toggle
    - Add a `scanEnabled: boolean` field to `ProfileMeta` in `src/domain/meals/store.ts` (not `src/contracts/`), following the existing `halloween` pattern, with a safe default for stores that lack the field
    - Add a checkbox labeled "Experimental: scan a real receipt" to `SettingsScreen.tsx`
    - Leave `ledger.ts` and `evaluate.ts` untouched
    - _Requirements: 10.4, 10.5_

  - [x] 4.2 Add `ProfileProvider.feedExtraction`
    - In `src/app/ProfileProvider.tsx`, add `feedExtraction(extraction: ReceiptExtraction): Promise<FeedOutcome>` containing the shared tail of today's `feed(sampleId)`: read the snapshot and `activeId`, compute `nearest` via `nearestMeal` before submitting, look up the deal from `extraction.dealId`, `ledger.submit(extraction, nowMs, { companionId, savedCents })`, `refresh`, and return `{ ...result, sampleId, nearest }`
    - Refactor `feed(sampleId)` to keep its sample lookup and `sample.build(sampleEpochMs ?? nowMs)` (judge-fixes sample purchase times), then delegate to `feedExtraction`, with identical behavior
    - Change `FeedOutcome.sampleId` from `string` to `string | null` (null for scans). A grep of `src/` for `sampleId` shows only `ProfileProvider.tsx` declares and sets it and `FeedScreen.tsx` uses it as a `tap` parameter, so no reader of `outcome.sampleId` needs to change. Re-run the grep before editing in case it changed
    - Return the full `FeedOutcome` so callers can show plain-words reasons
    - _Requirements: 2.4, 4.3, 4.4, 9.1, 9.3_

  - [x] 4.3 Write tests for `feedExtraction` and the toggle
    - With an in-memory ledger, assert `feedExtraction` calls `ledger.submit` with the right arguments and triggers `refresh`
    - Assert `feed(sampleId)` produces the same outcomes as before
    - Assert the `scanEnabled` field round-trips through the store and defaults safely when absent
    - _Requirements: 2.4, 9.1, 10.4_

- [x] 5. Receipt-scan feature UI
  - [x] 5.1 Implement the `useReceiptScan` state machine
    - In `src/features/receipt-scan/useReceiptScan.ts`, implement states `idle | reading | summary | low_confidence | error | timeout`
    - Accept `onOutcome(outcome: FeedOutcome)` as an input. On a result with confidence at or above `minExtractionConfidence`, call `profile.feedExtraction(extraction)`, pass the returned `FeedOutcome` to `onOutcome`, and keep only the Read_Summary fields (place, date and time, total) in hook state. Below it, do not call `feedExtraction`, so ledger, XP, and savings stay unchanged
    - Map `ExtractorError` kinds `timeout`, `decode`, and `load` to the timeout and error states with the ledger untouched
    - On every exit from `reading` (and on unmount), revoke any object URL and drop the Blob and ImageBitmap references. Any terminal state returns to `idle` on retry or retake
    - _Requirements: 1.5, 4.3, 5.1, 5.2, 6.1, 6.2, 6.3, 6.4, 6.5, 8.1, 8.4_

  - [x] 5.2 Build the `ScanPanel` component
    - In `src/features/receipt-scan/ScanPanel.tsx`, take props `onOutcome(outcome: FeedOutcome)` and `disabled` (true while FeedScreen is `busy`, which disables the Scan_Control), pass `onOutcome` to `useReceiptScan`, and render `<input type="file" accept="image/*" capture="environment" data-testid="scan-control">`, a progress indicator, and the views for each state, each with a `data-testid`
    - Read_Summary shows place, date and time, and total as read-only text with no editable fields, plus a retake control that re-opens the Scan_Control
    - The plain-words reason for evaluator rejections and reviews, the counted/XP view, the eat animation, and the evolution popup are shown by FeedScreen's existing `feed-result` panel, not duplicated in `ScanPanel`. Show "Hangori couldn't read this one" with a retake button for low confidence. Show visible timeout and error messages with retry buttons
    - Use generic labels only, with no third-party brand names or logos
    - _Requirements: 1.2, 1.5, 4.1, 4.2, 4.4, 4.5, 5.1, 6.1, 6.2, 6.3, 6.5, 9.4_

  - [x] 5.3 Wire `ScanPanel` into `FeedScreen`
    - Re-read `src/features/feed/FeedScreen.tsx` immediately before editing, because the judge-fixes merge changed it and it must not be edited from memory
    - Factor the body of `tap()` after `profile.feed(...)` into one shared `present(outcome)` that does `setShown({ outcome, at: Date.now() })` and, when `outcome.evolved`, `setEvolution(outcome)`. `tap` calls `present`, and `ScanPanel` receives `onOutcome={present}` and `disabled={busy}`
    - Mount `ScanPanel` inside the existing `profile.ready && active` block, between the `feed-result` section and the samples section, only when `scanEnabled` is true. When it is false, show only the sample receipts
    - Replace the fineprint paragraph "Camera scanning is not wired in this build" (`<p className="fineprint">`) with the ScanPanel
    - Keep the judge-fixes behavior unchanged: sample purchase times (`sampleEpochMs`, `whenLabel`, `sample.build(epochMs)`), the `Sprite motion="eat"` remounted via `key={shown.at}`, and `EvolutionOverlay` whose `onClose` clears `evolution` and navigates to the Companion screen (`/`)
    - A counted scan must show the same `feed-result` panel, eat animation, and evolution overlay as a counted sample
    - _Requirements: 1.1, 1.3, 1.4, 2.4, 10.5_

  - [x] 5.4 Write component tests for the scan flow
    - With a mocked `ReceiptExtractor`, cover each transition: idle to reading to summary, low confidence, timeout, decode error, asset load error, and retry or retake back to idle
    - Assert ledger, XP, and savings are unchanged on low confidence, timeout, and error
    - Assert object URL cleanup and that no image data is persisted
    - Assert gating: with `scanEnabled` true the Scan_Control shows above the samples and the old note is gone, and with it false only the samples show
    - Assert a counted scan renders `feed-result` with the `result__eat` sprite, and an evolving scan opens `EvolutionOverlay` whose close navigates to `/`
    - Assert the sample cards, the eat animation, and the evolution navigation are unchanged for sample taps (sample purchase times via `sampleEpochMs` and `whenLabel` still shown)
    - _Requirements: 1.1, 1.4, 1.5, 4.1, 4.2, 4.4, 4.5, 5.1, 5.2, 6.1, 6.2, 6.3, 6.4, 6.5, 8.1, 8.2, 10.5_

- [x] 6. Golden test and circuit breaker
  - [x] 6.1 Write the golden test
    - In `src/domain/receipts/tesseractExtractor.golden.test.ts`, run all 20 images in `spikes/receipts/output/` through `TesseractExtractor` using the Node-capable tesseract.js entry point
    - Reuse the ground truth from `spikes/receipts/receipts.js` and the spike's `merchantMatch`, `timeMatch`, `totalMatch`, and `receiptIdMatch` scoring
    - Assert at least 17 of 20 receipts have every field correct. R014 (tilted) counts like any other receipt toward that bar, with no separate R014 assertion
    - _Requirements: 3.4, 3.5, 10.1_

  - [x] 6.2 Run the golden test, with the circuit breaker
    - Run only the golden test file with the existing unit test script in `package.json`. This is the one early check in sprint mode
    - If it passes (at least 17 of 20, with R014 counted like any other receipt), set the `scanEnabled` default to `true` and continue
    - If it fails, adjust the parsing, deskew, or recognition code and retry, up to 3 tries total
    - If it is still under 17 of 20 after 3 tries: set the `scanEnabled` default to `false` so the Scan_Control shows only when the Settings toggle "Experimental: scan a real receipt" is on, and write the failing score and what was tried to `docs/session-log/receipt-capture.md`. Then STOP the whole task list and report the golden test result to Brandon. Do not run the remaining tasks and do not weaken or skip the test
    - _Requirements: 3.4, 3.5, 10.1, 10.4_

- [x] 7. Acceptance and e2e tests
  - [x] 7.1 Add a new acceptance test file for scan rules
    - Create a new file under `tests/acceptance/` and leave existing files untouched
    - Drive the extractor interface with synthetic `ReceiptExtraction` values from `SampleExtractor` and fixtures
    - Assert: the same rule order and outcomes as sample receipts; a second submission of the same receipt is rejected as a duplicate; XP is identical for different totals, item counts, and confidence values
    - _Requirements: 9.1, 9.2, 9.3_

  - [x] 7.2 Add the Playwright scan spec
    - In `e2e/receipt-scan.spec.ts`, use `setInputFiles` on `data-testid="scan-control"` with one Golden_Set image, following the `e2e/demo-walk.spec.ts` pattern
    - Assert the Feed screen shows `data-testid="feed-result"` with `data-outcome="counted"`
    - Do not run it here. It runs once in task 8.4
    - _Requirements: 10.2_

- [ ] 8. Final sequence (run in this order)
  - [x] 8.1 Regenerate screenshots
    - Run the existing script in `package.json` that executes `e2e/screenshots.spec.ts`, so `docs/screenshots/` reflects the new Feed screen
    - Use synthetic data only
    - _Requirements: 1.1, 1.4_

  - [x] 8.2 Run `npm run verify`
    - Run `npm run verify` (lint, typecheck, unit tests, acceptance tests) once. Fix failures and rerun
    - Circuit breaker: after 3 failed verify runs in a row, stop, write what was tried in `docs/session-log/`, and hand the task back. Never weaken, skip, or delete a check, and never edit existing acceptance tests
    - _Requirements: 9.5, 10.1_

  - [x] 8.3 Build
    - Run the build script from `package.json`
    - Confirm `ocr/` assets are in the output and are not in the precache manifest
    - _Requirements: 7.1, 7.4_

  - [-] 8.4 Run e2e once
    - Run the Playwright suite once, including `e2e/receipt-scan.spec.ts`
    - _Requirements: 10.2_

  - [~] 8.5 Update the README
    - List receipt scanning in the real-versus-mocked table
    - Describe scanning in the demo path, including the Settings toggle
    - _Requirements: 10.3_

  - [~] 8.6 Write the session log
    - Create `docs/session-log/receipt-capture.md` with exactly 5 lines: what was built, golden test result, verify and e2e results, choices made (including the `vite.config.ts` change), and open questions
    - _Requirements: 10.1_

  - [~] 8.7 Commit on branch `slice/receipt-capture`
    - Create or switch to branch `slice/receipt-capture`, stage files by name (no `git add -A`), and commit
    - The commit message names the steering and spec files used: `.kiro/steering/hangori-rules.md`, `.kiro/steering/tech.md`, `.kiro/steering/structure.md`, `.kiro/steering/product.md`, `.kiro/specs/receipt-capture/requirements.md`, `.kiro/specs/receipt-capture/design.md`
    - Run each git command on its own, with no chaining
    - _Requirements: 9.5_

  - [~] 8.8 Push the branch, no merge
    - The branch tracks `origin/main`, so push explicitly with `git push origin slice/receipt-capture`
    - Brandon authorized this push in the task request. Do not merge, tag, release, or deploy, and do not force push
    - _Requirements: 9.5_

## Notes

- No task is optional. Sprint mode runs `npm run verify` once, in 8.2.
- The design has no Correctness Properties section, so there are no property-based test tasks. Tests are unit, component, golden, acceptance, and e2e.
- Task 1.2 edits `vite.config.ts`, which `AGENTS.md` treats as build config. The design requires it, and it is limited to OCR asset copy, precache exclusion, and the runtime cache rule.
- Task 6.2 is the golden-test circuit breaker and can stop the whole run.
- The `ProfileMeta` change in `src/domain/meals/store.ts` is not a contract change, so no CR is needed.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "2.2", "4.1"] },
    { "id": 2, "tasks": ["2.3", "3.1", "4.2"] },
    { "id": 3, "tasks": ["3.2", "4.3"] },
    { "id": 4, "tasks": ["3.3", "5.1"] },
    { "id": 5, "tasks": ["5.2"] },
    { "id": 6, "tasks": ["5.3"] },
    { "id": 7, "tasks": ["5.4", "6.1"] },
    { "id": 8, "tasks": ["6.2"] },
    { "id": 9, "tasks": ["7.1", "7.2"] },
    { "id": 10, "tasks": ["8.1"] },
    { "id": 11, "tasks": ["8.2"] },
    { "id": 12, "tasks": ["8.3"] },
    { "id": 13, "tasks": ["8.4"] },
    { "id": 14, "tasks": ["8.5"] },
    { "id": 15, "tasks": ["8.6"] },
    { "id": 16, "tasks": ["8.7"] },
    { "id": 17, "tasks": ["8.8"] }
  ]
}
```
