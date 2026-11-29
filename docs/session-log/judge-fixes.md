2026-11-29 09:21 (machine clock) · slice/judge-fixes, branched from origin/main ff4311e (PR #3, new art, merged).
Deals: all 10 dated deals now end Mar 10 to Apr 30, 2027, in terms text and expiresAtMs; the fixture test's old 2026 range check was replaced by "after Jan 29, 2027, in Mar or Apr 2027". Open in your food app opens an in-app sheet with a Close button, so the 16 links became buttons.
Feed: cards show "Bought 8 hours ago" and similar; too-soon cites the rule with the receipt's own gap, then "Next meal in ..."; the counted result shows the chomping companion beside +10 XP; "Meet your <stage>" closes the popup and goes to Companion.
Also: Settings text, den sprites at 96px, README demo path and table, demo-ready requirements 17a, 19, 19a, 19b and 28 to 31, 13 screenshots regenerated (new: deal note).
Checks, run once: verify passed (149 tests in 10 files), build passed, e2e 13 passed and 1 skipped by design.
