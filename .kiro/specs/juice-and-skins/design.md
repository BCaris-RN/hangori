# Design Document

## Overview

Juice and Skins is a presentation layer added on top of the existing Hangori app. It introduces:

- Three Skins (Comic, Spooky, Daylight) driven by CSS custom properties and a `data-skin` attribute.
- A Splash screen shown on cold start (skippable with `?nosplash`).
- Synthesized sound effects and background music via the Web Audio API (no audio files).
- Haptics via `navigator.vibrate`.
- A real-time Sky (sun/moon, day/night blend, real moon phase) rendered from Skin tokens.
- Comic-skin speech-bubble and burst Callouts on companion events.
- A new "Sound & feel" Settings section, and an extended "Look" section.

Everything here is per-device presentation. It reads `CompanionState`/`CountedMeal` outcomes already produced by `src/domain/meals/` and `ProfileProvider`, but it writes nothing to the ledger, `ProfileMeta`, or IndexedDB. All new persistent state (skin, sky mode, sound/music/haptics on-off and volumes) lives in a single `localStorage`-backed module, `src/app/deviceSettings.ts`, which is new and sits beside the existing `src/app/ProfileProvider.tsx` and `src/app/deals.ts` — outside `src/domain/meals/` and outside the contracts.

Event-driven effects (sfx, haptics, callouts) are wired from the UI layer only: `FeedScreen` (meal counted / too soon / daily limit / duplicate / other rejections, level up), `HatchScene` (egg hatch), `EvolutionOverlay` (evolve), and generic button taps (a shared `useTapSound` hook used by `.btn` interactions). `src/domain/meals/` and `src/domain/companions/` stay plain TypeScript with no React, Web Audio, or vibration calls — this design adds no import from those directories into the new juice modules; the dependency runs the other way (UI reads domain outcomes and triggers juice).

## Architecture

```mermaid
graph TD
  subgraph Persistence
    DS[deviceSettings.ts<br/>localStorage]
  end
  subgraph UI Shell
    MAIN[main.tsx: skin bootstrap]
    APP[App.tsx]
    SPLASH[Splash.tsx]
    SETTINGS[SettingsScreen.tsx]
  end
  subgraph Juice modules (src/juice/)
    SFX[sfx.ts: Sfx_Module]
    MUSIC[music.ts: Music_Player]
    HAPTIC[haptics.ts: Haptics_Module]
    SKY[sky.ts + Sky.tsx]
    MOON[moonPhase.ts: pure fn]
    CALLOUT[CalloutHost.tsx + useCallout.ts]
  end
  subgraph Feature screens
    FEED[FeedScreen.tsx]
    HATCH[HatchScene.tsx]
    EVOLVE[EvolutionOverlay.tsx]
  end

  DS <--> SETTINGS
  DS --> SFX
  DS --> MUSIC
  DS --> HAPTIC
  DS --> SKY
  MAIN --> APP
  APP --> SPLASH
  APP --> SKY
  APP --> CALLOUT
  SKY --> MOON
  FEED --> SFX
  FEED --> HAPTIC
  FEED --> CALLOUT
  HATCH --> SFX
  EVOLVE --> SFX
  EVOLVE --> HAPTIC
  EVOLVE --> CALLOUT
```

### New top-level module: `src/juice/`

A new feature-agnostic folder, parallel to `src/ui/` and `src/app/`, holding everything in this spec that more than one feature needs: `sfx.ts`, `music.ts`, `haptics.ts`, `sky.ts`, `moonPhase.ts`, `Sky.tsx`, `CalloutHost.tsx`, `useCallout.ts`, `Splash.tsx`, and `skin.ts` (the tiny apply/read helper for `data-skin` + `theme-color`). This keeps `src/ui/` (generic primitives) and `src/app/` (profile/ledger wiring) unchanged in shape, and keeps every juice concern self-contained per the structure steering ("only what other features genuinely need moves up"). `src/app/deviceSettings.ts` stays in `src/app/` next to `ProfileProvider` and `deals.ts` since it is app-level state, not a UI primitive.

### Why this split

- Domain purity: `src/domain/meals/` and `src/domain/companions/` remain untouched (Constraint: no edits there). Juice reacts to already-computed outcomes (`FeedOutcome`, evolution before/after stage) passed down as props/return values — it never influences XP, timing, or ordering.
- Testability: `moonPhase.ts`, `sky.ts` (blend math), and `deviceSettings.ts` (parse/default logic) are pure functions with no DOM or React dependency, so they run fast under Vitest/fast-check.
- No ledger coupling: `deviceSettings.ts` uses its own `localStorage` key (`hangori:device-settings:v1`), distinct from the ledger's IndexedDB store and from `ProfileMeta`.

## Components and Interfaces

### `src/app/deviceSettings.ts`

```ts
export interface DeviceSettings {
  skin: "comic" | "spooky" | "daylight";
  sky: "auto" | "day" | "night";
  soundOn: boolean;
  soundVolume: number;   // 0..1
  musicOn: boolean;
  musicVolume: number;   // 0..1
  hapticsOn: boolean;
}

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings; // comic / auto / on,0.6 / off,0.5 / on

export function loadDeviceSettings(): DeviceSettings;     // reads localStorage, repairs/defaults bad fields
export function saveDeviceSettings(s: DeviceSettings): void;
export function subscribeDeviceSettings(fn: (s: DeviceSettings) => void): () => void; // same-tab pub/sub for React state
```

`loadDeviceSettings` parses the stored JSON with a permissive per-field check (Requirement 6.6): any missing key, wrong type, or out-of-range value (volumes clamped to `[0,1]`, enums checked against the literal union) falls back to that field's default individually, not the whole object. A tiny `useDeviceSettings()` hook in the same file wraps `loadDeviceSettings`/`saveDeviceSettings`/`subscribeDeviceSettings` in `useState`/`useEffect` for components.

### `src/juice/skin.ts`

```ts
export type Skin = DeviceSettings["skin"];
export const SKIN_BACKGROUND: Record<Skin, string>; // for theme-color + manifest
export function applySkin(skin: Skin): void; // sets document.documentElement.dataset.skin and <meta name="theme-color">
```

Called once synchronously in `main.tsx` before `createRoot(...).render(...)` (reads `loadDeviceSettings()` directly, no React), satisfying "before first paint" (Req 1.10). `SettingsScreen` calls `applySkin` again on change (Req 1.11), through the `useDeviceSettings` setter.

### `src/ui/theme.css` → token split

`theme.css` keeps its structural rules (layout, panel shapes, animations) but every color/font/shadow value becomes a token read via `var(--token)`, with three value blocks selected by attribute:

```css
:root,
html[data-skin="spooky"] { --bg: #110820; --ink: #f4ead7; --font-head: var(--font); --font-body: var(--font); ... }
html[data-skin="comic"]    { --bg: #fff6e4; --ink: #1a1a1a; --font-head: "Bangers", var(--font); --font-body: "Comic Neue", var(--font); ... }
html[data-skin="daylight"] { --bg: #f6ecd9; --ink: #2a2015; --font-head: var(--font); --font-body: var(--font); ... }
```

`h1`/headline/button rules switch from `var(--font)` to `var(--font-head)`; body text uses `--font-body`. The night-sky `body::before` background (currently hard-coded in `body`) moves into the new `Sky` component (see below) so it can vary by Skin/time instead of being a fixed CSS gradient; `theme.css` keeps only the scanline/vignette `body::after` overlay, and that overlay is itself skinned to fade out in Daylight (Req 1.5, 1.4 keeps Spooky identical). Existing selectors (`.panel`, `.btn`, `.chip`, `.sprite`, `.overlay`, `.sheet`, `.switch`, `.xpbar`) are untouched structurally; only the custom-property values they already reference change per Skin, so `CompanionScreen.css`, `FeedScreen.css`, `SettingsScreen.css` need no edits.

Contrast (Req 1.6): Comic uses black ink on a light halftone background and orange accent on dark panels; Daylight reuses Spooky's purple/orange accents darkened enough against parchment. Both are verified by the axe-core sweep (Req 9.6), which is the enforcement mechanism — no separate contrast calculator is introduced.

### Fonts (resolves Open Question 1)

The `google/fonts` GitHub repo ships Bangers and Comic Neue only as `.ttf` (`ofl/bangers/Bangers-Regular.ttf`; `ofl/comicneue/ComicNeue-{Regular,Bold,Italic,BoldItalic,Light,LightItalic}.ttf`), each with its own `OFL.txt`. No `.woff2` is published upstream for either family. Per the constraint of adding no conversion tooling or package, this design self-hosts the `.ttf` files as-is:

- `public/fonts/Bangers-Regular.ttf`, `public/fonts/Bangers-OFL.txt`
- `public/fonts/ComicNeue-Regular.ttf`, `public/fonts/ComicNeue-Bold.ttf`, `public/fonts/ComicNeue-OFL.txt`

```css
@font-face {
  font-family: "Bangers";
  src: url("/fonts/Bangers-Regular.ttf") format("truetype");
  font-display: swap;
  font-weight: 400;
}
@font-face {
  font-family: "Comic Neue";
  src: url("/fonts/ComicNeue-Regular.ttf") format("truetype");
  font-display: swap;
  font-weight: 400;
}
@font-face {
  font-family: "Comic Neue";
  src: url("/fonts/ComicNeue-Bold.ttf") format("truetype");
  font-display: swap;
  font-weight: 700;
}
```

This satisfies Requirement 1.7's `@font-face`/`font-display: swap`/license-file shape with `.ttf` in place of `.woff2`; the README (Req 10.4) notes this deviation (OFL permits redistributing the unmodified `.ttf`). `vite-plugin-pwa`'s `globPatterns` gains `ttf` (alongside `txt` for the license files, which are static assets, not something users need offline, but are cheap to include) so the fonts precache (Req 1.8). No CDN `<link>` or `@import` is added anywhere (Req 1.9).

### Splash (`src/juice/Splash.tsx`)

```ts
export default function Splash({ onStart }: { onStart: () => void }): JSX.Element;
```

Rendered by `App.tsx` as a full-screen overlay (`position: fixed; inset: 0; z-index: 900`, above normal content, below nothing else) when `showSplash` state is true. `App` computes `showSplash` once on mount: `false` if `new URLSearchParams(location.search).has("nosplash")`, else `true`. Tapping the start button (or pressing Enter/Space on it, since it is a real `<button>`) calls `onStart`, which sets `showSplash = false` and calls `unlockAudio()` (see Sfx below) so the very first user gesture both dismisses the splash and satisfies the browsers' audio-unlock requirement. The Splash uses the active Skin (reads `data-skin`, already applied pre-paint) and renders Hangori's stage-2 sprite via the existing `Sprite` component with `motion={reducedMotion ? "none" : "idle"}`.

`index.html`'s hard-coded `theme-color` becomes the Comic Skin's background color (`#fff6e4`, matching the new manifest default), and `vite.config.ts`'s manifest `theme_color`/`background_color` change to the same value (Req 2.6); `main.tsx`'s pre-paint `applySkin` call then overrides the meta tag immediately if a different Skin was saved, so there's no flash for returning users.

Existing specs: `e2e/demo-walk.spec.ts`, `e2e/smoke.spec.ts`, and `e2e/screenshots.spec.ts` are updated to append `?nosplash` to every `page.goto` call (the smoke spec's parametrized `page.goto(route)` becomes `page.goto(`${route}?nosplash`)`). A new Splash-specific e2e test is the only one that loads `/` without the flag.

### Sound effects (`src/juice/sfx.ts`)

```ts
export type SfxName = "tap" | "hatch" | "chomp" | "levelup" | "evolve" | "buzz";
export function unlockAudio(): void;           // creates/resumes the shared AudioContext on a user gesture
export function playSfx(name: SfxName, settings: Pick<DeviceSettings, "soundOn" | "soundVolume">): void;
```

A single lazily-created `AudioContext` module singleton. `playSfx` early-returns with no oscillator created when `soundOn` is false (Req 3.6, verified directly in a unit test per Req 9.4) or when `window.AudioContext`/`webkitAudioContext` is undefined or the context's `state !== "running"` (Req 3.8 — caught in a `try/catch` so no error ever escapes). Each sound is a short sequence of `OscillatorNode` (square/triangle) + `GainNode` envelope pairs scheduled with `context.currentTime` offsets, gain scaled by `soundVolume` (Req 3.7):

| Name | Shape |
|---|---|
| `tap` | one short square blip |
| `hatch` | rising triangle chirp |
| `chomp` | two quick square notes (bite) |
| `levelup` | 4-note rising square arpeggio |
| `evolve` | longer 6-note triangle+square fanfare, louder/longer than `levelup` |
| `buzz` | two low square pulses (rejection) |

Callers: a shared `useTapButton`-style approach is avoided in favor of a single capture-phase `pointerup`/`click` listener installed once in `App.tsx` that calls `playSfx("tap", ...)` for any `.btn`/`[role=button]` activation (Req 3.3) — this needs no per-button edits across existing screens. `FeedScreen` calls `playSfx` with `"chomp"` on `counted`, `"buzz"` on any non-counted outcome (`too_soon`, `daily_limit`, `duplicate`, rejections, review) (Req 3.4), and separately `"levelup"` when `outcome.leveledUp` is true. `EvolutionOverlay` calls `playSfx("evolve", ...)` when it mounts (not on `levelup`, since evolve already implies a level milestone and Req 3.4 maps evolve to fanfare specifically). `HatchScene` calls `playSfx("hatch", ...)` when its `burst` phase starts (Req 3.5).

All four of these callers read the current `DeviceSettings` via `useDeviceSettings()` so sound respects the live sound-on/volume state without needing a context provider.

### Haptics (`src/juice/haptics.ts`)

```ts
export type HapticName = "tap" | "eat" | "levelup" | "cantEat";
export const HAPTIC_SUPPORTED: boolean; // typeof navigator.vibrate === "function"
export function vibrate(name: HapticName, settings: Pick<DeviceSettings, "hapticsOn">): void;
```

`vibrate` no-ops silently when `hapticsOn` is false or `HAPTIC_SUPPORTED` is false (Req 4.3, 4.5), otherwise calls `navigator.vibrate(pattern)` with a distinct pattern per name (Req 4.1). Wired from the same call sites as sfx: the global tap listener, `FeedScreen` (eat on counted, cantEat on too_soon/daily_limit), `EvolutionOverlay`/level-up (levelup). `SettingsScreen`'s Haptics row renders "Not supported on this device" instead of the toggle when `!HAPTIC_SUPPORTED` (Req 4.4).

### Background music (`src/juice/music.ts`)

```ts
export function startMusic(volume: number): void;
export function stopMusic(): void;
export function setMusicVolume(volume: number): void;
```

A step sequencer driven by `setInterval`-free scheduling (uses `AudioContext.currentTime` look-ahead, the standard Web Audio scheduling pattern, to avoid drift) over a fixed loop of a two-voice minor-key melody plus a simple kick/hat pattern, all synthesized oscillators/noise buffers — no decoded audio asset. `startMusic`/`stopMusic` are called from a small effect in `App.tsx` that watches `musicOn` from `useDeviceSettings()` and calls `startMusic` only once the shared `AudioContext` is unlocked (tracked by a `isAudioUnlocked()` export from `sfx.ts`); if the user turns music on before unlocking (e.g., before tapping Splash), the effect retries on the next `unlockAudio()` call. Visibility: a `document.addEventListener("visibilitychange", ...)` in the same effect calls `context.suspend()`/`context.resume()` (Req 5.6). Volume changes call `setMusicVolume` on an always-present master `GainNode`, independent of the sfx gain path (Req 5.5). Default off (Req 5.2).

### Sky (`src/juice/sky.ts`, `src/juice/moonPhase.ts`, `src/juice/Sky.tsx`)

```ts
// moonPhase.ts — pure
export type MoonPhase = "new" | "waxing-crescent" | "first-quarter" | "waxing-gibbous"
  | "full" | "waning-gibbous" | "last-quarter" | "waning-crescent";
export function moonPhase(dateUtcMs: number): MoonPhase;          // synodic-month arithmetic, no network
export function moonPhaseFraction(dateUtcMs: number): number;     // 0..1 through the cycle, for the 8-way bucketing above

// sky.ts — pure
export type SkyMode = "day" | "night";
export interface SkyBlend { mode: SkyMode; blendToOther: number } // 0 = pure mode, 1 = fully the other
export function skyBlend(localMinutesSinceMidnight: number): SkyBlend; // day 06:00–18:00, ±60min blend at each edge
export function resolveSky(setting: DeviceSettings["sky"], nowMs: number): SkyBlend; // "day"/"night" force; "auto" delegates to skyBlend
```

`moonPhase` uses the standard synodic-month reference-new-moon epoch calculation (days since a known new moon, modulo the ~29.53-day synodic period), entirely arithmetic — satisfies Req 7.1 (no network). `Sky.tsx` is a background `<div>` (rendered once in `App.tsx`, behind `.app-content`, replacing the old fixed CSS gradient in `theme.css`) that re-resolves `resolveSky` on a `setInterval` tick no coarser than 30s (comfortably inside the Req 7.10 60-second bound) and renders:
- a moon SVG shape chosen from `moonPhase(Date.now())`, shown whenever `mode === "night"` or blending toward night (Req 7.2),
- a pale sun shown when `mode === "day"` or blending toward day (Req 7.4),
- colors interpolated between the Skin's `--sky-day-*`/`--sky-night-*` tokens by `blendToOther` (Req 7.5, 7.7),
- static (no twinkle/drift animation) stars/sun rays when `Reduced_Motion` is active (Req 7.9), reusing the existing global `prefers-reduced-motion` CSS block in `theme.css` plus a `matchMedia` read in `Sky.tsx` for the JS-driven parts (interval still runs; only animation classes are suppressed).

`resolveSky` reads `Date` with local-timezone `getHours()`/`getMinutes()`, so no `Intl`/timezone API or location permission is used (Req 7.6).

### Comic callouts (`src/juice/CalloutHost.tsx`, `src/juice/useCallout.ts`)

```ts
export type CompanionEvent = "meal" | "levelup" | "evolve" | "cantEat" | "duplicate";
export function useCallout(): { fire(event: CompanionEvent): void };
```

`CalloutHost` is mounted once in `App.tsx` (sibling to the route `<main>`) and renders at most one active bubble + one active burst, each auto-removed via `setTimeout` after 2.5s or less (Req 8.4) or immediately on `Reduced_Motion` minus the animation only (still times out the same way). `useCallout().fire(event)` pushes to that host's state (a tiny module-level event emitter, mirroring the `subscribeDeviceSettings` pattern, so `useCallout` works from `FeedScreen`, `HatchScene` is not a caller since hatch has no Companion_Event per the glossary, and `EvolutionOverlay` without prop-drilling). The host renders nothing (`display: none` via early return) unless `data-skin="comic"` (Req 8.3). Both bubble and burst are `position: fixed` with `pointer-events: none` and a high `z-index` below the splash/overlay (900 range, same tier as Splash since they never co-occur) so they never intercept clicks on the controls beneath them (resolves Open Question 2) — Playwright locators for existing testids (`pick-hangori`, sample buttons, etc.) remain clickable while a callout is visible. Text is rendered in a visually-hidden-safe way: visible text IS the accessible name (a plain text node), inside an `aria-live="polite"` wrapper (Req 8.6), so no separate SR-only duplicate is needed.

Event → text mapping is a single lookup table in `useCallout.ts`:

| Event | Bubble | Burst |
|---|---|---|
| `meal` | "Yum!" | "CHOMP!" |
| `levelup` | "I feel stronger!" | "LEVEL UP!" |
| `evolve` | — (burst only, per Req 8.1/8.2 omission of evolve from the bubble list) | "EVOLVED!" |
| `cantEat` | "I'm stuffed!" | "NOPE!" |
| `duplicate` | "Already ate that one!" | "NOPE!" |

`FeedScreen` fires `meal`/`cantEat`/`duplicate` from the same `describe()`/`tap()` logic that already classifies `decision.reasonCode`, and fires `levelup` separately when `outcome.leveledUp`. `EvolutionOverlay` fires `evolve` on mount. No callout contains a third-party name (Req 8.7) — the table above is the exhaustive content.

### Settings (`src/features/settings/SettingsScreen.tsx`)

The existing "Look" section gains a Skin radio group (`data-testid="skin-{comic|spooky|daylight}"`) and a Sky radio group (`data-testid="sky-{auto|day|night}"`) above the existing Halloween toggle. A new "Sound & feel" section adds: sound toggle (`sound-toggle`), sound volume range input (`sound-volume`), music toggle (`music-toggle`), music volume range input (`music-volume`), and haptics toggle (`haptics-toggle`) or the "Not supported on this device" text. Every control is a native `<input type="radio"|"checkbox"|"range">` with an associated `<label>`, so keyboard operability and accessible names (Req 6.7) come for free; each gets a `data-testid`. All controls read/write through `useDeviceSettings()`, which calls `saveDeviceSettings` synchronously on every change (Req 6.3) — no debounce, since `localStorage` writes here are small and infrequent. "Reset everything" (`settings-reset-confirm`) continues to call only `profile.reset()`; it is not wired to `deviceSettings`, so Device_Settings are left untouched (Req 6.8).

## Data Models

```ts
// src/app/deviceSettings.ts
interface DeviceSettings {
  skin: "comic" | "spooky" | "daylight";
  sky: "auto" | "day" | "night";
  soundOn: boolean;
  soundVolume: number;  // clamped 0..1
  musicOn: boolean;
  musicVolume: number;  // clamped 0..1
  hapticsOn: boolean;
}
```

Stored as one JSON blob under `localStorage["hangori:device-settings:v1"]`. Not a Zod schema in `src/contracts/` (that directory is reserved for ledger/meal contracts per the structure steering and the CR gate) — instead `loadDeviceSettings` does its own narrow, dependency-free validation (type + range check per field, default on failure), since this is local presentation state, not a cross-feature contract.

No changes to any schema in `src/contracts/index.ts`, `CompanionState`, `CountedMeal`, or `ProfileMeta`.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Most of this feature is UI rendering, Web Audio synthesis, and `localStorage` I/O — not suited to property-based testing (per the design's own guidance: UI rendering, side-effect-only operations, and simple read/write settings use example-based and mock-based tests instead; see Testing Strategy). Two pieces of pure, input-varying logic qualify for PBT: the moon-phase calculator and the device-settings sanitizer. The sky day/night blend (`skyBlend`) is a single deterministic numeric interpolation over one bounded input (minutes-since-midnight) and is adequately covered by a handful of example tests at the boundaries (06:00, 18:00, ±60min) rather than a property.

### Property 1: Device settings sanitizing is idempotent and always in range

For all JSON-decodable values stored under the settings key (including partially-malformed objects with missing fields, wrong types, or out-of-range numbers), `loadDeviceSettings` SHALL return a `DeviceSettings` whose fields are all within their valid domains (the three literal unions and the two volumes in `[0,1]`), and re-saving and reloading that result SHALL return an identical value.

**Validates: Requirements 6.6**

### Property 2: Moon phase is a function of time, cyclic over one synodic month

For all UTC timestamps, `moonPhase` SHALL return one of the eight defined phase buckets, and advancing the timestamp by one synodic month (~29.53 days) SHALL return the same bucket (within the bucket's own tolerance window), reflecting the cyclic nature of the calculation.

**Validates: Requirements 7.1**

(The four specific known new/full-moon dates in Requirement 9.1 are covered as unit test examples, not as a property, since they are concrete expected outputs rather than a universal relationship — see Testing Strategy.)

## Error Handling

- **No Web Audio support / context not unlocked** (`sfx.ts`, `music.ts`): every call is wrapped so a thrown/missing API degrades to a no-op; verified by Req 3.8 and the existing pattern already used for `AudioContext` feature detection.
- **No `navigator.vibrate`** (`haptics.ts`): `HAPTIC_SUPPORTED` guards every call; `SettingsScreen` shows the fallback text instead of a toggle that would do nothing.
- **Malformed/missing `localStorage` entry** (`deviceSettings.ts`): per-field default fallback, never a thrown error, never a blank app (Req 6.6). A `localStorage` write that throws (e.g., private mode / quota) is caught and ignored — the in-memory setting still applies for the session, matching the no-ledger-write guarantee (settings are best-effort persistence, not required for correctness).
- **Unknown `data-skin` value** (e.g., a future stale saved skin string): `applySkin`/`loadDeviceSettings` fall back to `"comic"` via the same enum-range check as other fields.
- **Splash blocking automation**: the `?nosplash` escape hatch is the error-prevention mechanism for existing/new e2e suites; no other guard is needed since Playwright always controls the URL.
- **Callouts covering controls**: `pointer-events: none` on both callout layers removes this class of failure structurally rather than by timing.

## Testing Strategy

**Unit tests (Vitest)**
- `moonPhase`/`moonPhaseFraction`: the four known dates from Req 9.1 (new 2026-12-09 00:51, full 2026-12-24 01:28, new 2027-01-07 20:24, full 2027-01-22 12:17), each asserted within about one day of the expected bucket.
- `skyBlend`: boundary examples at 05:00 (pure night), 06:00 (blend start), 06:30 (mid-blend), 07:00 (pure day), and the mirrored evening boundaries.
- `deviceSettings`: new user defaults to Comic Skin (Req 9.2); each of the seven settings persists across a simulated reload (Req 9.3) — one parametrized test per field over the existing settings list.
- `sfx.ts` with a mocked `AudioContext`: no oscillator constructed while `soundOn` is false (Req 9.4); no throw when `AudioContext` is undefined.
- `haptics.ts`: no `navigator.vibrate` call while `hapticsOn` is false or unsupported; `SettingsScreen` renders "Not supported on this device" when `vibrate` is absent (Req 9.5).
- Existing `tests/acceptance/` suite: unchanged, must keep passing (Req 9.9) — nothing in `src/domain/meals/` is touched.

**Property tests (Vitest + fast-check, ≥100 iterations each)**
- Feature: juice-and-skins, Property 1: device settings sanitizing is idempotent and always in range — generate arbitrary partial/malformed JSON-like objects, assert `loadDeviceSettings` output is always in-domain and stable under save/reload.
- Feature: juice-and-skins, Property 2: moon phase is a function of time, cyclic over one synodic month — generate arbitrary UTC timestamps, assert the phase bucket matches after advancing by one synodic month.

**Accessibility tests (Playwright + `@axe-core/playwright`)**
- Run on Companion, Deals, Feed, Savings, Settings, and the Splash, once per Skin (3 skins × 6 screens = 18 runs), asserting zero violations (Req 9.6).

**E2E tests (Playwright)**
- Splash → tap → app (the one spec that loads `/` without `?nosplash`).
- Switching between the three Skins in Settings updates `data-skin` and visible tokens.
- A Comic Callout appears after a counted meal (Comic Skin active) and does not appear in Spooky/Daylight.
- Settings controls for Sky, sound, music, and Haptics toggle and persist.
- All existing specs (`demo-walk.spec.ts`, `smoke.spec.ts`, `screenshots.spec.ts`) updated to append `?nosplash` (Req 9.8), except the new Splash test.
- `tests/acceptance/` left untouched and passing (Req 9.9).

No PBT is used for Splash, Settings UI, Sfx/Music/Haptics side effects, or Callouts — these are exercised by the unit, accessibility, and e2e tests above, consistent with the "UI rendering / side-effect-only" exclusion in the PBT guidance.
