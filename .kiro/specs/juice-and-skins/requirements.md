# Requirements Document

## Introduction

Juice and Skins adds presentation polish to Hangori: three switchable skins (Comic, Spooky, Daylight), a splash page, synthesized sound effects and music, haptics, a real-time sky with the current moon phase, and Comic-skin callouts. All of it is per-device presentation. None of it touches the meal rules, the ledger, or the contracts.

Grounding in the current repo:
- `src/ui/theme.css` holds all colors, the monospace font stack, pixel-notched `box-shadow` borders, a fixed night-sky `body` background (moon and stars), scanlines, and a `prefers-reduced-motion` block. It is the Spooky look today.
- `index.html` hard-codes `<meta name="theme-color" content="#1a1a2e">`. `vite.config.ts` sets the manifest `theme_color` and `background_color` to `#1a1a2e`, and Workbox `globPatterns` does not include `woff2`.
- `src/features/settings/SettingsScreen.tsx` already has a "Look" section holding the Halloween forms toggle (`halloween-toggle`, stored in the profile provider).
- `e2e/demo-walk.spec.ts`, `e2e/smoke.spec.ts` and `e2e/screenshots.spec.ts` all start with `page.goto("/")` or a route and would be blocked by a splash. The screenshots spec writes `docs/screenshots/01` to `13`.
- `@axe-core/playwright` is listed in `approved_packages` in `docs/speed.yml` and is installed in `node_modules`, so no package request is needed for the accessibility check.

## Glossary

- **App**: The Hangori single-page application.
- **Skin**: A named set of design tokens (color, font, border, shadow, sky) selected by the `data-skin` attribute on the `<html>` element. The values are `comic`, `spooky` and `daylight`.
- **Token**: A CSS custom property that carries one design value.
- **Device_Settings**: The per-device presentation settings, stored in `localStorage` outside the ledger and outside `ProfileMeta`.
- **Splash**: The full-screen start page shown on cold start.
- **Sfx_Module**: The single module that synthesizes every sound effect with the Web Audio API.
- **Music_Player**: The step-sequencer module that synthesizes the background chiptune.
- **Haptics_Module**: The module that calls `navigator.vibrate`.
- **Sky**: The background scene showing a sun or a moon, with dawn and dusk blends.
- **Moon_Phase_Calculator**: The pure function that computes the moon phase from a date.
- **Callout**: A Comic-skin speech bubble or burst shown on a companion event.
- **Companion_Event**: One of: meal counted, level up, evolve, can't eat now (too soon or daily limit), duplicate receipt.
- **Reduced_Motion**: The `prefers-reduced-motion: reduce` media condition.
- **Settings_Screen**: The Settings route of the App.

## Requirements

### Requirement 1: Skins

**User Story:** As a user, I want to pick a look for the App, so that it matches my taste and stays readable.

#### Acceptance Criteria

1. THE App SHALL define every color, font family, border and shadow value of `theme.css` as Tokens, with one value set per Skin selected by the `data-skin` attribute on the `<html>` element.
2. WHEN no saved skin exists, THE App SHALL apply the Comic Skin.
3. THE Comic Skin SHALL use Bangers for headlines and buttons, Comic Neue for body text, halftone-dot backgrounds, thick black panel borders, slightly tilted cards, bold primary colors, and orange as the accent.
4. THE Spooky Skin SHALL render the same look as the current `theme.css`.
5. THE Daylight Skin SHALL use a light parchment look with the same purple and orange accents as the Spooky Skin.
6. THE App SHALL meet WCAG 2.2 AA contrast for all text and for focus indicators in each of the three Skins.
7. THE App SHALL serve the Bangers and Comic Neue `.woff2` files, with their `OFL.txt` license files, from `public/fonts/`, loaded by `@font-face` rules with `font-display: swap`.
8. THE App SHALL include the font files in the service worker precache so that the fonts render with no network.
9. THE App SHALL request no font or stylesheet from any CDN.
10. WHEN the page loads, THE App SHALL set `data-skin` and the `theme-color` meta value from the saved skin before the first paint.
11. WHEN the skin changes, THE App SHALL update the `theme-color` meta value to the new Skin's background color.

### Requirement 2: Splash page

**User Story:** As a user, I want a start screen with a tap, so that the App feels like a game and sound can play.

#### Acceptance Criteria

1. WHEN the App cold-starts without `?nosplash` in the URL, THE App SHALL show the Splash full-screen in the active Skin, with the HANGORI logo, Hangori's stage-2 sprite with its idle bob, and the text "Tap to start".
2. WHEN the user taps the Splash, THE App SHALL close the Splash, show the App, and resume or create the Web Audio context.
3. WHEN the URL contains `?nosplash`, THE App SHALL skip the Splash.
4. WHILE Reduced_Motion is active, THE Splash SHALL show the sprite without the idle bob.
5. THE Splash SHALL be operable with the keyboard and expose an accessible name for the start control.
6. THE App SHALL set the manifest `background_color` and `theme_color` to the Comic Skin's background color.
7. THE existing e2e specs `smoke.spec.ts` and `demo-walk.spec.ts`, and the screenshots spec, SHALL load the App with `?nosplash`.

### Requirement 3: Sound effects

**User Story:** As a user, I want short 8-bit sounds on my actions, so that the App feels alive.

#### Acceptance Criteria

1. THE Sfx_Module SHALL synthesize every sound with the Web Audio API, using square and triangle waves with short envelopes, and SHALL load no audio file.
2. THE Sfx_Module SHALL provide these sounds: button tap, egg hatch, eat chomp, level up (rising arpeggio), evolve (a bigger fanfare than level up), and can't eat now or rejected (low double buzz).
3. WHEN the user activates any button, THE App SHALL play the button tap sound.
4. WHEN a Companion_Event occurs, THE App SHALL play the sound mapped to it: meal counted to chomp, level up to arpeggio, evolve to fanfare, and can't eat now or duplicate or any rejection to the double buzz.
5. WHEN the egg hatch scene starts hatching, THE App SHALL play the egg hatch sound.
6. WHILE the sound setting is off, THE Sfx_Module SHALL create no oscillator and produce no output.
7. THE Sfx_Module SHALL scale every sound by the saved sound volume.
8. IF the browser has no Web Audio support or the audio context is not yet unlocked, THEN THE Sfx_Module SHALL skip the sound and throw no error.

### Requirement 4: Haptics

**User Story:** As a phone user, I want small vibrations on key moments, so that the App feels tactile.

#### Acceptance Criteria

1. THE Haptics_Module SHALL define distinct `navigator.vibrate` patterns for tap, eat, level up and can't eat now.
2. WHEN a tap, eat, level up or can't eat now event occurs and the Haptics setting is on, THE Haptics_Module SHALL call `navigator.vibrate` with the matching pattern.
3. WHILE the Haptics setting is off, THE Haptics_Module SHALL make no `navigator.vibrate` call.
4. IF `navigator.vibrate` is not a function, THEN THE Settings_Screen SHALL show the text "Not supported on this device" in the Haptics row in place of the toggle.
5. IF `navigator.vibrate` is not a function, THEN THE Haptics_Module SHALL ignore every haptic request and throw no error.

### Requirement 5: Background music

**User Story:** As a user, I want optional spooky-cute background music, so that the App has atmosphere.

#### Acceptance Criteria

1. THE Music_Player SHALL synthesize an original looping chiptune in a minor key with a step sequencer of two melodic voices and simple percussion, and SHALL load no audio file.
2. THE Music_Player SHALL be off by default.
3. WHEN the music setting is turned on and the audio context is unlocked, THE Music_Player SHALL start the loop and repeat it without a gap that the user can hear.
4. WHEN the music setting is turned off, THE Music_Player SHALL stop all scheduled notes.
5. THE Music_Player SHALL scale its output by the saved music volume, separately from the sound effects volume.
6. WHILE the page is hidden, THE Music_Player SHALL pause playback, and WHEN the page becomes visible again and music is on, THE Music_Player SHALL resume.

### Requirement 6: Settings

**User Story:** As a user, I want Look and Sound and feel settings, so that I control how the App looks and sounds on my device.

#### Acceptance Criteria

1. THE Settings_Screen SHALL show a "Look" section containing the Skin choice (Comic, Spooky, Daylight; default Comic), the Sky choice (Auto, Day, Night; default Auto), and the existing Halloween forms toggle.
2. THE Settings_Screen SHALL show a "Sound & feel" section containing: sound effects on or off (default on), sound effects volume (default 60%), music on or off (default off), music volume, and Haptics on or off (default on).
3. WHEN the user changes a setting, THE App SHALL apply the change immediately and save it to Device_Settings.
4. WHEN the App loads, THE App SHALL restore every saved setting from Device_Settings.
5. THE App SHALL store Device_Settings in `localStorage` only, and SHALL write nothing to the ledger, to `ProfileMeta`, or to IndexedDB for these settings.
6. IF a saved setting is missing, malformed, or out of range, THEN THE App SHALL use that setting's default value.
7. THE Settings_Screen SHALL give every control an accessible name, make each control keyboard-operable, and give each control a `data-testid`.
8. WHEN the user chooses Reset everything, THE App SHALL leave Device_Settings unchanged.

### Requirement 7: Sky

**User Story:** As a user, I want the background sky to match the real time and moon, so that the App feels connected to my day.

#### Acceptance Criteria

1. THE Moon_Phase_Calculator SHALL compute the moon phase from a date using only on-device arithmetic, with no network call.
2. THE Sky SHALL draw the moon shape for the phase that the Moon_Phase_Calculator returns for the current date.
3. WHILE the Sky setting is Auto and the device local time is between 18:00 and 06:00, THE Sky SHALL show the night sky with the moon.
4. WHILE the Sky setting is Auto and the device local time is between 06:00 and 18:00, THE Sky SHALL show a lighter day sky with a pale sun.
5. WHILE the Sky setting is Auto and the device local time is within 60 minutes of 06:00 or 18:00, THE Sky SHALL blend the day and night sky colors in proportion to the time distance.
6. THE Sky SHALL use the device's local time zone and SHALL ask for no location permission.
7. THE Sky SHALL take its colors from the active Skin's Tokens.
8. WHILE the Sky setting is Day or Night, THE Sky SHALL show that sky regardless of the local time.
9. WHILE Reduced_Motion is active, THE Sky SHALL show a still sky with no moving stars or drifting elements.
10. WHEN the local time crosses a blend boundary while the App is open, THE Sky SHALL update within 60 seconds.

### Requirement 8: Comic callouts

**User Story:** As a user on the Comic skin, I want speech bubbles and burst words on events, so that the App feels like a comic book.

#### Acceptance Criteria

1. WHILE the Comic Skin is active, WHEN a Companion_Event occurs, THE App SHALL show a speech bubble from the companion with the mapped text: meal counted "Yum!", level up "I feel stronger!", can't eat now "I'm stuffed!", duplicate "Already ate that one!".
2. WHILE the Comic Skin is active, WHEN a Companion_Event occurs, THE App SHALL show a burst callout in comic lettering with the mapped text: meal counted "CHOMP!", level up "LEVEL UP!", evolve "EVOLVED!", can't eat now or duplicate "NOPE!".
3. WHILE the Spooky or Daylight Skin is active, THE App SHALL show no speech bubble and no burst callout.
4. THE App SHALL remove each Callout after a fixed display time of 2.5 seconds or less.
5. WHILE Reduced_Motion is active, THE App SHALL show each Callout without animated movement.
6. THE Callout text SHALL be present in the accessibility tree as a polite live region message and SHALL meet WCAG 2.2 AA contrast.
7. THE Callouts SHALL contain no third-party brand name or logo.

### Requirement 9: Tests

**User Story:** As a maintainer, I want automated checks for the new behavior, so that the polish does not regress.

#### Acceptance Criteria

1. THE Moon_Phase_Calculator unit tests SHALL check the phase against these known UTC dates, each within about one day: new moon 2026-12-09 00:51, full moon 2026-12-24 01:28, new moon 2027-01-07 20:24, full moon 2027-01-22 12:17.
2. THE unit tests SHALL check that a new user gets the Comic Skin.
3. THE unit tests SHALL check that each setting persists across a reload, for every setting listed in Requirement 6.
4. THE unit tests SHALL check, with a mocked `AudioContext`, that the Sfx_Module creates no oscillator while the sound setting is off.
5. THE unit tests SHALL check that the Haptics_Module makes no `navigator.vibrate` call while off or unsupported, and that the Settings_Screen shows "Not supported on this device" when `vibrate` is absent.
6. THE accessibility tests SHALL run `@axe-core/playwright` on the main screens (Companion, Deals, Feed, Savings, Settings) and the Splash in each of the three Skins and report zero violations.
7. THE e2e tests SHALL cover: Splash then tap then App; switching between the three Skins in Settings; a Comic Callout after a counted meal; and the Settings controls for Sky, sound, music and Haptics.
8. THE e2e tests SHALL load pages with `?nosplash` except for the Splash test.
9. THE existing meal-rule acceptance tests in `tests/acceptance/` SHALL pass unchanged.

### Requirement 10: Docs

**User Story:** As a judge, I want the README and screenshots to show the new look, so that I can see the features without running the App.

#### Acceptance Criteria

1. THE screenshots spec SHALL regenerate the existing screenshots in `docs/screenshots/` with `?nosplash`, in the Comic Skin.
2. THE screenshots spec SHALL add one Companion shot and one Feed shot for the Spooky Skin and for the Daylight Skin.
3. THE README SHALL add sections for Skins, Sound & feel, the Splash, and the Sky.
4. THE README SHALL credit the Bangers and Comic Neue fonts and state their SIL Open Font License.
5. THE README SHALL update the "What is real and what is mocked" table to state that sound, music, haptics, skins and the moon phase are real and run on the device, and that haptics need a browser that supports vibration.
6. THE docs SHALL use no third-party brand name.

## Constraints

- No npm packages are added. `@axe-core/playwright` is already approved in `docs/speed.yml` and installed, so it is used as is.
- No edits to `src/domain/meals/`, `src/contracts/` or `tests/acceptance/`. Device_Settings live in `localStorage`, outside the ledger and `ProfileMeta`. No change request is needed.
- No third-party brand names or logos in the UI, the callouts, the docs or the fonts' credits beyond the font names Bangers and Comic Neue and the OFL license text.
- Fonts are self-hosted from `public/fonts/` with their `OFL.txt` files. No CDN request at any time.
- The App works offline. Fonts, sprites and all audio are available with no network. Audio is synthesized, so no audio files exist.
- Skins, sound, haptics and the Sky never change XP, meal outcomes, or the order of rule checks.
- Each feature folder stays self-contained. Shared modules (Sfx_Module, Music_Player, Haptics_Module, Device_Settings, Moon_Phase_Calculator) go in a location that does not import from feature internals. Pure logic (moon phase, sky blend, settings parsing) has no React dependency so it can be unit tested.
- Work only in the folders the tasks name. Changes to `vite.config.ts`, `index.html` and the manifest (Requirements 1 and 2) are required by this spec. Any other build or CI change needs Brandon's approval.
- Run `npm run verify` before marking any task done. Do not edit acceptance tests to make them pass.

## Open Questions

- The Google Fonts GitHub repo (`google/fonts`) may ship Bangers and Comic Neue as `.ttf`. If no `.woff2` exists there, the build step must convert the `.ttf` files without adding a package. This needs a decision, since a converter may need an unapproved tool.
- Existing e2e specs assume `getByTestId("pick-hangori")` and similar controls are visible immediately. Comic callouts and the new splash must not cover these controls during tests.
- The existing "Look" section already holds the Halloween toggle. This spec keeps it there and adds Skin and Sky.
