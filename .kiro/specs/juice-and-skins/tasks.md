# Implementation Plan: Juice and Skins

## Overview

Ten groups, in order: Skins, Splash, Sound effects, Haptics, Music, Settings, Sky, Comic callouts, Tests, Docs. An eleventh Final sequence runs the full checks once. Language is TypeScript (React + Vite), as in the design. Pure logic (moon phase, sky blend, settings parsing) stays free of React so it can be unit tested.

## Standing rules for every task

- Sprint mode. Run one shell command per call. Never use `cd` or `Set-Location`, and never chain commands with `;` or `&&`. Run each command from the project root `G:\hangori`.
- Add no npm packages. `@axe-core/playwright` is already approved in `docs/speed.yml` and installed.
- Do not edit anything in `src/domain/meals/`, `src/contracts/`, or any existing file in `tests/acceptance/`.
- Use only the existing `package.json` scripts: `lint`, `typecheck`, `test`, `build`, `e2e`, `verify`.
- Groups 1 to 8 and 10 do not run the full test suite. Only the closing sub-task of each group runs lint and typecheck.
- Never weaken, skip, or delete a check to make it pass.
- Steering and spec files to name in every commit message: `.kiro/steering/hangori-rules.md`, `.kiro/steering/tech.md`, `.kiro/steering/structure.md`, `.kiro/steering/product.md`, `.kiro/specs/juice-and-skins/requirements.md`, `.kiro/specs/juice-and-skins/design.md`.

## Closing sub-task procedure (used by tasks 1.5, 2.4, 3.3, 4.3, 5.3, 6.3, 7.3, 8.3, 9.8, 10.3)

1. Run `npm run lint` as its own command. Fix any errors and rerun.
2. Run `npm run typecheck` as its own command. Fix any errors and rerun.
3. Confirm the current branch is `slice/juice-and-skins`. Run `git status --short` first, then stage only the files this group changed with `git add <paths>` naming each path (never `git add .`, `git add -A` or `git add -u`). Leave any other changed or untracked file unstaged. Commit with a message that names the group and lists the steering and spec files above.
4. Run `git push origin slice/juice-and-skins`. The branch tracks `origin/main`, so the remote and branch are explicit. No force, no merge, no tag.
5. Circuit breaker: if lint or typecheck still fails after 3 fix attempts for the group, commit only the files that pass, skip the rest of the group without weakening any check, append one line to `docs/session-log/juice-and-skins.md`, and move on to the next group. Keep that log file at 10 lines or fewer in total, one line per skipped group, each line short.

## Tasks

- [ ] 1. Skins
  - [x] 1.1 Create Device_Settings module
    - Ensure the working branch is `slice/juice-and-skins` (create it from the current branch with `git switch -c slice/juice-and-skins` if it does not exist).
    - Create `src/app/deviceSettings.ts` with `DeviceSettings`, `DEFAULT_DEVICE_SETTINGS` (comic, auto, sound on at 0.6, music off at 0.5, haptics on), `loadDeviceSettings`, `saveDeviceSettings`, `subscribeDeviceSettings`, and the `useDeviceSettings` hook.
    - Store one JSON blob under `localStorage["hangori:device-settings:v1"]`. Validate each field alone and fall back to that field's default. Clamp volumes to 0..1. Catch `localStorage` write errors.
    - Write nothing to the ledger, `ProfileMeta`, IndexedDB, or `src/contracts/`.
    - _Requirements: 1.2, 6.3, 6.4, 6.5, 6.6_

  - [x] 1.2 Create skin helper and pre-paint bootstrap
    - Create `src/juice/skin.ts` with `Skin`, `SKIN_BACKGROUND`, and `applySkin`, which sets `document.documentElement.dataset.skin` and the `theme-color` meta value.
    - Call `applySkin(loadDeviceSettings().skin)` in `src/main.tsx` before `createRoot(...).render(...)`.
    - Make `useDeviceSettings` changes to `skin` call `applySkin`.
    - _Requirements: 1.10, 1.11_

  - [x] 1.3 Convert `src/ui/theme.css` to Tokens with three Skin blocks
    - Turn every color, font family, border, and shadow value into a Token. Add value blocks for `html[data-skin="spooky"]`, `comic`, and `daylight`. Keep Spooky identical to the current look. Make Comic the `:root` default.
    - Comic: Bangers headings and buttons, Comic Neue body, halftone backgrounds, thick black borders, slightly tilted cards, bold primary colors, orange accent. Daylight: light parchment with the Spooky purple and orange accents.
    - Switch headline and button rules to `--font-head` and body text to `--font-body`. Choose values that meet WCAG 2.2 AA contrast for text and focus indicators.
    - Move the night-sky gradient out of `body` (the Sky component takes it over in group 7) and make the scanline overlay fade out in Daylight.
    - Do not edit `CompanionScreen.css`, `FeedScreen.css`, or `SettingsScreen.css` unless a hard-coded color blocks a Skin.
    - _Requirements: 1.1, 1.3, 1.4, 1.5, 1.6_

  - [x] 1.4 Self-host fonts and precache them
    - Place `Bangers-Regular.ttf`, `ComicNeue-Regular.ttf`, `ComicNeue-Bold.ttf`, and their `OFL.txt` files in `public/fonts/`. Use the files from the `google/fonts` repository as-is, with no conversion tool, as the design decides. Fetch them with a single download command per file.
    - Add `@font-face` rules with `font-display: swap` to `src/ui/theme.css`. Add no CDN `<link>` or `@import`.
    - Add `ttf` and `txt` to the Workbox `globPatterns` in `vite.config.ts`. This change is required by the spec.
    - _Requirements: 1.7, 1.8, 1.9_

  - [-] 1.5 Closing: lint, typecheck, commit, push for group 1
    - Follow the closing sub-task procedure.
    - _Requirements: 1.1 to 1.11_

- [ ] 2. Splash page
  - [~] 2.1 Build the Splash and wire it into App
    - Create `src/juice/Splash.tsx`: a full-screen overlay with the HANGORI logo, Hangori's stage-2 sprite using the existing `Sprite` component with the idle bob (`motion="none"` under Reduced_Motion), the text "Tap to start", and a real `<button>` with an accessible name, so Enter and Space work.
    - In `src/App.tsx`, compute `showSplash` once on mount (false when the URL has `nosplash`). On start, hide the Splash. The audio unlock call is added in group 3.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

  - [~] 2.2 Set Comic background in `index.html` and the manifest
    - Change the `theme-color` meta in `index.html` and the manifest `theme_color` and `background_color` in `vite.config.ts` to `#fff6e4` (the Comic background).
    - _Requirements: 2.6_

  - [~] 2.3 Add `?nosplash` to existing e2e specs
    - Update `e2e/demo-walk.spec.ts`, `e2e/smoke.spec.ts`, and `e2e/screenshots.spec.ts` so every `page.goto` loads with `?nosplash` (the smoke spec uses `` `${route}?nosplash` ``).
    - _Requirements: 2.7, 9.8_

  - [~] 2.4 Closing: lint, typecheck, commit, push for group 2
    - Follow the closing sub-task procedure.
    - _Requirements: 2.1 to 2.7_

- [ ] 3. Sound effects
  - [~] 3.1 Create the Sfx_Module
    - Create `src/juice/sfx.ts` with `SfxName`, `unlockAudio`, `isAudioUnlocked`, and `playSfx(name, settings)`. Use one lazy shared `AudioContext`.
    - Synthesize `tap`, `hatch`, `chomp`, `levelup`, `evolve` (bigger than `levelup`), and `buzz` with square and triangle oscillators and short gain envelopes. Load no audio file.
    - Create no oscillator when `soundOn` is false. Scale gain by `soundVolume`. Skip silently, inside a `try/catch`, when Web Audio is missing or the context is not running.
    - _Requirements: 3.1, 3.2, 3.6, 3.7, 3.8_

  - [~] 3.2 Wire sounds into the UI
    - In `src/App.tsx`, call `unlockAudio()` when the Splash starts, and install one capture-phase listener that plays `tap` for any `.btn` or `[role=button]` activation.
    - In `FeedScreen.tsx`, play `chomp` on counted, `buzz` on every non-counted outcome, and `levelup` when `outcome.leveledUp`. In `HatchScene.tsx`, play `hatch` when the burst phase starts. In `EvolutionOverlay.tsx`, play `evolve` on mount.
    - Read the live `DeviceSettings` through `useDeviceSettings()`. Do not change any meal outcome, XP, or rule order.
    - _Requirements: 3.3, 3.4, 3.5_

  - [~] 3.3 Closing: lint, typecheck, commit, push for group 3
    - Follow the closing sub-task procedure.
    - _Requirements: 3.1 to 3.8_

- [ ] 4. Haptics
  - [~] 4.1 Create the Haptics_Module
    - Create `src/juice/haptics.ts` with `HapticName`, `HAPTIC_SUPPORTED`, and `vibrate(name, settings)`. Define distinct patterns for `tap`, `eat`, `levelup`, and `cantEat`.
    - Make no `navigator.vibrate` call when `hapticsOn` is false or `vibrate` is not a function, and throw no error.
    - _Requirements: 4.1, 4.2, 4.3, 4.5_

  - [~] 4.2 Wire haptics into the UI
    - Call `vibrate` from the global tap listener in `App.tsx`, from `FeedScreen.tsx` (`eat` on counted, `cantEat` on `too_soon` and `daily_limit`, `levelup` on level up), and from `EvolutionOverlay.tsx`.
    - Export `HAPTIC_SUPPORTED` for the Settings screen to show "Not supported on this device" (rendered in group 6).
    - _Requirements: 4.2, 4.4_

  - [~] 4.3 Closing: lint, typecheck, commit, push for group 4
    - Follow the closing sub-task procedure.
    - _Requirements: 4.1 to 4.5_

- [ ] 5. Background music
  - [~] 5.1 Create the Music_Player
    - Create `src/juice/music.ts` with `startMusic`, `stopMusic`, and `setMusicVolume`. Use a look-ahead step sequencer on the shared `AudioContext` with two melodic voices in a minor key and simple noise-buffer percussion. Load no audio file.
    - Route output through a master `GainNode` separate from the sfx gain. `stopMusic` cancels all scheduled notes.
    - _Requirements: 5.1, 5.3, 5.4, 5.5_

  - [~] 5.2 Wire music into App
    - In `src/App.tsx`, add an effect on `musicOn` and `musicVolume`: start the loop only after the audio context is unlocked (retry on the next `unlockAudio()`), stop when off, default off.
    - Add a `visibilitychange` listener that suspends the context while hidden and resumes it when visible and music is on.
    - _Requirements: 5.2, 5.3, 5.4, 5.5, 5.6_

  - [~] 5.3 Closing: lint, typecheck, commit, push for group 5
    - Follow the closing sub-task procedure.
    - _Requirements: 5.1 to 5.6_

- [ ] 6. Settings
  - [~] 6.1 Extend the "Look" section
    - In `src/features/settings/SettingsScreen.tsx`, add a Skin radio group (`skin-comic`, `skin-spooky`, `skin-daylight` as `data-testid`) and a Sky radio group (`sky-auto`, `sky-day`, `sky-night`) above the existing Halloween toggle. Keep the Halloween toggle where it is.
    - Use native inputs with associated labels. Changes apply immediately and save through `useDeviceSettings()`.
    - _Requirements: 6.1, 6.3, 6.7_

  - [~] 6.2 Add the "Sound & feel" section
    - Add controls with `data-testid`: `sound-toggle`, `sound-volume`, `music-toggle`, `music-volume`, `haptics-toggle`. Use native checkbox and range inputs with labels.
    - When `HAPTIC_SUPPORTED` is false, show the text "Not supported on this device" in the Haptics row in place of the toggle.
    - Leave "Reset everything" calling only `profile.reset()` so Device_Settings stay unchanged.
    - _Requirements: 4.4, 6.2, 6.3, 6.4, 6.7, 6.8_

  - [~] 6.3 Closing: lint, typecheck, commit, push for group 6
    - Follow the closing sub-task procedure.
    - _Requirements: 6.1 to 6.8, 4.4_

- [ ] 7. Sky
  - [~] 7.1 Create the pure moon-phase and sky-blend functions
    - Create `src/juice/moonPhase.ts` with `MoonPhase`, `moonPhase`, and `moonPhaseFraction`, using synodic-month arithmetic from a reference new moon. Use no network.
    - Create `src/juice/sky.ts` with `SkyMode`, `SkyBlend`, `skyBlend` (day 06:00 to 18:00, a 60-minute blend at each edge), and `resolveSky` (forces day or night, otherwise uses local `getHours()` and `getMinutes()`).
    - Neither file imports React.
    - _Requirements: 7.1, 7.3, 7.4, 7.5, 7.6, 7.8_

  - [~] 7.2 Create the Sky component and wire it into App
    - Create `src/juice/Sky.tsx`: a background element behind the app content that draws the moon shape for the current phase at night, a pale sun by day, and colors blended from the active Skin's `--sky-day-*` and `--sky-night-*` Tokens. Define those Tokens in `src/ui/theme.css`.
    - Re-resolve on an interval of 30 seconds or less. Under Reduced_Motion render a still sky with no moving stars or drift.
    - Mount it in `src/App.tsx`. Ask for no location permission.
    - _Requirements: 7.2, 7.3, 7.4, 7.5, 7.7, 7.9, 7.10_

  - [~] 7.3 Closing: lint, typecheck, commit, push for group 7
    - Follow the closing sub-task procedure.
    - _Requirements: 7.1 to 7.10_

- [ ] 8. Comic callouts
  - [~] 8.1 Create the callout host and hook
    - Create `src/juice/useCallout.ts` with `CompanionEvent`, the event-to-text table from the design, and `useCallout().fire(event)` backed by a small module-level emitter.
    - Create `src/juice/CalloutHost.tsx`: renders one speech bubble and one burst, both `position: fixed` with `pointer-events: none`, inside an `aria-live="polite"` wrapper. Remove each after 2.5 seconds or less. Render nothing unless `data-skin="comic"`. Under Reduced_Motion drop the movement animation only.
    - Use no third-party brand name or logo. Meet WCAG 2.2 AA contrast.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

  - [~] 8.2 Mount the host and fire events
    - Mount `CalloutHost` once in `src/App.tsx`. In `FeedScreen.tsx` fire `meal`, `cantEat`, and `duplicate` from the existing outcome classification, and `levelup` when `outcome.leveledUp`. In `EvolutionOverlay.tsx` fire `evolve` on mount.
    - _Requirements: 8.1, 8.2_

  - [~] 8.3 Closing: lint, typecheck, commit, push for group 8
    - Follow the closing sub-task procedure.
    - _Requirements: 8.1 to 8.7_

- [ ] 9. Tests
  - [~] 9.1 Moon-phase unit tests
    - Add `src/juice/moonPhase.test.ts` checking the phase for new moon 2026-12-09 00:51 UTC, full moon 2026-12-24 01:28 UTC, new moon 2027-01-07 20:24 UTC, and full moon 2027-01-22 12:17 UTC, each within about one day.
    - Add `src/juice/sky.test.ts` with boundary examples at 05:00, 06:00, 06:30, 07:00, and the mirrored evening times.
    - _Requirements: 9.1, 7.5_

  - [~] 9.2 Device-settings unit tests
    - Add `src/app/deviceSettings.test.ts`: a new user gets the Comic Skin; each of skin, sky, soundOn, soundVolume, musicOn, musicVolume, and hapticsOn persists across a simulated reload; missing, malformed, and out-of-range values fall back per field.
    - _Requirements: 9.2, 9.3, 6.6_

  - [~] 9.3 Property tests with fast-check (at least 100 runs each)
    - **Property 1: Device settings sanitizing is idempotent and always in range.** Generate arbitrary partial or malformed objects, check `loadDeviceSettings` output is in-domain and stable under save and reload. Put it in `src/app/deviceSettings.property.test.ts`.
    - **Property 2: Moon phase is a function of time, cyclic over one synodic month.** Generate arbitrary UTC timestamps, check the bucket is one of the eight phases and matches after advancing one synodic month, within the bucket tolerance. Put it in `src/juice/moonPhase.property.test.ts`.
    - **Validates: Requirements 6.6, 7.1**

  - [~] 9.4 Sfx and haptics unit tests
    - Add `src/juice/sfx.test.ts` with a mocked `AudioContext`: no oscillator is created while `soundOn` is false, and no error is thrown when `AudioContext` is undefined.
    - Add `src/juice/haptics.test.ts`: no `navigator.vibrate` call while off or unsupported. Add a Settings screen render test that shows "Not supported on this device" when `vibrate` is absent.
    - _Requirements: 9.4, 9.5, 3.6, 3.8, 4.3, 4.4, 4.5_

  - [~] 9.5 Accessibility tests with `@axe-core/playwright`
    - Add `e2e/a11y.spec.ts`. For each of the three Skins (set through `localStorage` before load), run axe on Companion, Deals, Feed, Savings, Settings (loaded with `?nosplash`) and on the Splash (loaded without it). Assert zero violations. Fix real contrast problems in the Skin Tokens, not by disabling rules.
    - _Requirements: 9.6, 1.6, 8.6_

  - [~] 9.6 End-to-end tests
    - Add `e2e/juice.spec.ts` covering: Splash, tap, App (loaded without `?nosplash`); switching among the three Skins in Settings updates `data-skin`; a Comic Callout appears after a counted meal and not under Spooky or Daylight; the Settings controls for Sky, sound, music, and Haptics toggle and persist after reload.
    - Load every other page with `?nosplash`. Confirm existing testids such as `pick-hangori` stay clickable while a Callout is visible.
    - _Requirements: 9.7, 9.8, 2.1, 2.2, 6.3, 6.4, 8.1, 8.3_

  - [~] 9.7 Confirm acceptance tests are untouched
    - Run `git status` for `tests/acceptance/` as its own command and confirm no existing file there changed. Do not run the full suite here.
    - _Requirements: 9.9_

  - [~] 9.8 Closing: lint, typecheck, commit, push for group 9
    - Follow the closing sub-task procedure. Note that `npm run lint` covers `src` and `e2e` only.
    - _Requirements: 9.1 to 9.9_

- [ ] 10. Docs
  - [~] 10.1 Update the screenshots spec
    - In `e2e/screenshots.spec.ts`, regenerate the existing `docs/screenshots/01` to `13` shots with `?nosplash` and the Comic Skin set before load.
    - Add one Companion shot and one Feed shot each for the Spooky Skin and the Daylight Skin, using new file names that do not overwrite `01` to `13`.
    - _Requirements: 10.1, 10.2_

  - [~] 10.2 Update the README
    - Add sections for Skins, Sound & feel, the Splash, and the Sky.
    - Credit Bangers and Comic Neue and state their SIL Open Font License. Note that the `.ttf` files are self-hosted unmodified.
    - Update the "What is real and what is mocked" table: sound, music, haptics, skins, and the moon phase are real and run on the device. Haptics need a browser that supports vibration.
    - Use no third-party brand name.
    - _Requirements: 10.3, 10.4, 10.5, 10.6_

  - [~] 10.3 Closing: lint, typecheck, commit, push for group 10
    - Follow the closing sub-task procedure. Stage the new screenshot images by name.
    - _Requirements: 10.1 to 10.6_

- [ ] 11. Final sequence
  - [~] 11.1 Run `npm run verify` once
    - Run it as its own command. If it fails, read the error, fix it, and rerun, up to 3 tries. After 3 failures, stop trying, write what was tried to `docs/session-log/juice-and-skins.md` (keeping the file at 10 lines or fewer), and report.
    - _Requirements: 9.9_

  - [~] 11.2 Run `npm run build` once
    - Run it as its own command. Fix and rerun up to 3 tries, then report.
    - _Requirements: 1.8, 2.6_

  - [~] 11.3 Run `npm run e2e` once
    - Run it as its own command. Fix and rerun up to 3 tries, then report. Do not edit or skip tests to make them pass.
    - _Requirements: 9.6, 9.7, 9.8_

  - [~] 11.4 Push and report
    - Stage any fix files by name, commit with a message naming the steering and spec files above, and run `git push origin slice/juice-and-skins`. Do not merge, tag, or force push.
    - Stop. Report which groups landed, which were skipped by the circuit breaker, and the results of verify, build, and e2e.

## Notes

- No tasks are optional. Property tests are included because the design has a Correctness Properties section.
- Each closing sub-task is the only place lint and typecheck run for its group. The full suite runs once in task 11.
- `docs/session-log/juice-and-skins.md` is created only if needed and stays at 10 lines or fewer.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["1.4"] },
    { "id": 4, "tasks": ["1.5"] },
    { "id": 5, "tasks": ["2.1"] },
    { "id": 6, "tasks": ["2.2"] },
    { "id": 7, "tasks": ["2.3"] },
    { "id": 8, "tasks": ["2.4"] },
    { "id": 9, "tasks": ["3.1"] },
    { "id": 10, "tasks": ["3.2"] },
    { "id": 11, "tasks": ["3.3"] },
    { "id": 12, "tasks": ["4.1"] },
    { "id": 13, "tasks": ["4.2"] },
    { "id": 14, "tasks": ["4.3"] },
    { "id": 15, "tasks": ["5.1"] },
    { "id": 16, "tasks": ["5.2"] },
    { "id": 17, "tasks": ["5.3"] },
    { "id": 18, "tasks": ["6.1"] },
    { "id": 19, "tasks": ["6.2"] },
    { "id": 20, "tasks": ["6.3"] },
    { "id": 21, "tasks": ["7.1"] },
    { "id": 22, "tasks": ["7.2"] },
    { "id": 23, "tasks": ["7.3"] },
    { "id": 24, "tasks": ["8.1"] },
    { "id": 25, "tasks": ["8.2"] },
    { "id": 26, "tasks": ["8.3"] },
    { "id": 27, "tasks": ["9.1"] },
    { "id": 28, "tasks": ["9.2"] },
    { "id": 29, "tasks": ["9.3"] },
    { "id": 30, "tasks": ["9.4"] },
    { "id": 31, "tasks": ["9.5"] },
    { "id": 32, "tasks": ["9.6"] },
    { "id": 33, "tasks": ["9.7"] },
    { "id": 34, "tasks": ["9.8"] },
    { "id": 35, "tasks": ["10.1"] },
    { "id": 36, "tasks": ["10.2"] },
    { "id": 37, "tasks": ["10.3"] },
    { "id": 38, "tasks": ["11.1"] },
    { "id": 39, "tasks": ["11.2"] },
    { "id": 40, "tasks": ["11.3"] },
    { "id": 41, "tasks": ["11.4"] }
  ]
}
```
