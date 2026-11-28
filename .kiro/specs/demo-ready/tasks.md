# Demo-ready spec: tasks

Branch: `slice/demo-ready`, merged in PR #1. Run lint, typecheck and tests after each wave and commit. Never edit `tests/acceptance/`, `src/contracts/` or `package.json`.

All tasks shipped in commits `5df385a` (wave 1), `56b76fc` (wave 2), `f5f7322` (wave 3) and `511b8cf` (wave 4).

## Wave 1: meal rules (requirements 1 to 4)
- [x] 1.1 `fingerprint.ts` and `time.ts` (the wait formatter)
- [x] 1.2 `evaluate.ts` so all acceptance tests pass unchanged
- [x] 1.3 `ledger.ts` with memory and IndexedDB stores, serialised submits, atomic meal and XP write
- [x] 1.4 Ledger tests: duplicate, simultaneous submits, atomic XP, reload

## Wave 2: companions and demo data (requirements 5 to 14, 18, 21 to 22)
- [x] 2.1 `stages.ts` and `roster.ts` with unit and property tests
- [x] 2.2 Deals adapter interface and mock
- [x] 2.3 Demo seed (one companion at each stage, rule-abiding history) with tests
- [x] 2.4 Sample receipts built from the fixtures, with tests for every scenario

## Wave 3: UI (requirements 5 to 11, 15 to 17, 19 to 22, 24 to 26)
- [x] 3.1 Sprite engine, XP bar, evolution overlay
- [x] 3.2 `ProfileProvider`
- [x] 3.3 Companion screen (egg picker, main view, den)
- [x] 3.4 Feed, Deals, Savings, Settings screens
- [x] 3.5 Theme: dark purple and pumpkin orange, pixel borders, scanlines, reduced motion

## Wave 4: proof and docs (requirements 23, 27)
- [x] 4.1 `e2e/demo-walk.spec.ts` for the 60-second path, with a timing assertion
- [x] 4.2 `e2e/screenshots.spec.ts` (runs only when `SCREENSHOTS=1`)
- [x] 4.3 Offline check against a production build (run as a one-off script, not committed)
- [x] 4.4 README, journal entry, PR
