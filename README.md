```text
╔═════════════════════════════════════════════════════════╗
║                  ✦  H A N G O R I  ✦                   ║
╠═════════════════════════════════════════════════════════╣
║                                                         ║
║ ██╗  ██╗ █████╗ ███╗   ██╗ ██████╗  ██████╗ ██████╗ ██╗ ║
║ ██║  ██║██╔══██╗████╗  ██║██╔════╝ ██╔═══██╗██╔══██╗██║ ║
║ ███████║███████║██╔██╗ ██║██║  ███╗██║   ██║██████╔╝██║ ║
║ ██╔══██║██╔══██║██║╚██╗██║██║   ██║██║   ██║██╔══██╗██║ ║
║ ██║  ██║██║  ██║██║ ╚████║╚██████╔╝╚██████╔╝██║  ██║██║ ║
║ ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝ ╚═════╝  ╚═════╝ ╚═╝  ╚═╝╚═╝ ║
║                                                         ║
╚═════════════════════════════════════════════════════════╝
```

# Hangori

**Raise a spooky pixel creature by eating real meals, and save money doing it.**

Live demo: https://hangori.vercel.app (installable, works offline).

Hangori collects restaurant coupons in one place. When you log a real meal with a receipt, your companion eats, gains XP, levels up and evolves. The goal is saving money on food. It is not about eating out more, so the app is built to resist gaming: a receipt counts once, a family feast counts as one meal, and a companion eats like one person.

Built for **Kiroween 2026**, category **Resurrection**: it revives the 90s virtual pet and the newspaper coupon clipper.

All data is synthetic. There is no account, no login and no backend. Everything runs on your device and works offline.

<table>
  <tr>
    <td><img src="docs/screenshots/01-pick-companion.png" width="200" alt="Pick one of five eggs"></td>
    <td><img src="docs/screenshots/02-hatched.png" width="200" alt="Hangori the Goblin hatches"></td>
    <td><img src="docs/screenshots/04-meal-counted.png" width="200" alt="A meal counts, plus 10 XP and a level up"></td>
  </tr>
  <tr>
    <td align="center">Pick an egg</td>
    <td align="center">Watch it hatch</td>
    <td align="center">Log a meal, level up</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/05-evolution.png" width="200" alt="Hangori evolves into a Scamp"></td>
    <td><img src="docs/screenshots/07-too-soon.png" width="200" alt="Hangori is full. This receipt is only 30 min after your last meal, and meals need 3 hours between them. Next meal in 2h 10m."></td>
    <td><img src="docs/screenshots/12-demo-den.png" width="200" alt="The demo den: a companion at every stage"></td>
  </tr>
  <tr>
    <td align="center">Evolve</td>
    <td align="center">Try to game it</td>
    <td align="center">The demo den</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/09-deals.png" width="200" alt="Deals with generic Open in your food app buttons"></td>
    <td><img src="docs/screenshots/10-savings.png" width="200" alt="Savings total"></td>
    <td><img src="docs/screenshots/11-settings.png" width="200" alt="Settings and the meal rules in play"></td>
  </tr>
  <tr>
    <td align="center">Deals</td>
    <td align="center">Savings</td>
    <td align="center">Settings</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/13-deal-note.png" width="200" alt="The in-app note that Open in your food app shows"></td>
    <td></td>
    <td></td>
  </tr>
  <tr>
    <td align="center">Deal note</td>
    <td></td>
    <td></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/14-companion-spooky.png" width="200" alt="The Companion screen in the Spooky skin"></td>
    <td><img src="docs/screenshots/15-feed-spooky.png" width="200" alt="The Feed screen in the Spooky skin"></td>
    <td></td>
  </tr>
  <tr>
    <td align="center">Spooky: Companion</td>
    <td align="center">Spooky: Feed</td>
    <td></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/16-companion-daylight.png" width="200" alt="The Companion screen in the Daylight skin"></td>
    <td><img src="docs/screenshots/17-feed-daylight.png" width="200" alt="The Feed screen in the Daylight skin"></td>
    <td></td>
  </tr>
  <tr>
    <td align="center">Daylight: Companion</td>
    <td align="center">Daylight: Feed</td>
    <td></td>
  </tr>
</table>

Screenshots `01` to `13` use the default Comic skin. `14` to `17` show the Spooky and Daylight skins.

## Try it in 60 seconds

The app is phone-first, so use a phone-sized window (or your browser's device mode).

1. **Start.** On the splash page, tap **Tap to start**. (Add `?nosplash` to the URL to skip it.) That tap also lets the browser play sound.
2. **Pick a companion.** Tap Hangori's egg and watch it hatch.
3. **Feed it.** Tap **Feed Hangori**, then **Burger and fries**. Each sample card says when its receipt was bought. The meal counts: **+10 XP**, a level-up, and Hangori chomps in the result card.
4. **Evolve it.** Tap **Street tacos**. It is the second meal, so Hangori evolves into a Scamp, in its Halloween form. Tap **Meet your Scamp** and you land on the Companion screen.
5. **Try to cheat.** Back on **Feed**, tap **Same burger, photographed again** (rejected as already eaten), then **Another meal right away**. The result cites the rule: **Hangori is full. This receipt is only 30 min after your last meal, and meals need 3 hours between them.** and then **Next meal in 2h 10m.** Tap **Family feast** for a $108.50 order: it counts as one meal, with the same 10 XP as the $14.97 burger.
6. **See the rest.** The other samples cover a hardware store, a three-day-old receipt, a future date, a receipt with no time and an unreadable one. Each shows its reason in plain words and awards no XP.
7. **Browse deals.** On **Deals**, tap **Open in your food app**. A note says what the full app would do with the deal's code, and you stay in the app.

Want to see every stage at once? On the first screen tap **Load the demo den** (also in Settings). It loads one companion at each of the four stages and leaves Hangori's egg waiting, so you can run the steps above from there. **Reset everything** in Settings starts over.

A scripted version of this path runs in `e2e/demo-walk.spec.ts`. It takes about 5 seconds by machine, most of it the hatch animation.

## Skins

Hangori has three skins, chosen in **Settings, Look**:

- **Comic** (the default): Bangers headings, Comic Neue body text, halftone backgrounds, thick black borders and speech-bubble callouts when your companion eats, levels up or evolves.
- **Spooky**: the original dark purple and orange look.
- **Daylight**: light parchment with the Spooky purple and orange accents.

The skin is set before the first paint, so there is no flash of the wrong look. Your choice is saved on the device, not in the meal ledger, so **Reset everything** does not change it.

## Sound & feel

Sound effects, background music and haptics are all on by default. **Settings, Sound & feel** has a switch and a volume slider for sound and for music, and a switch for haptics.

- **Sounds** (tap, hatch, chomp, level up, evolve, and a buzz for a rejected meal) are synthesized on the device with Web Audio. No audio file is loaded.
- **Music** is a short looping tune generated on the device the same way. It pauses while the app is in the background.
- **Haptics** use the browser's vibration support. On a device without it, Settings shows "Not supported on this device".

Browsers only allow sound after a tap, so audio starts when you tap the splash page. These settings are saved on the device and are not touched by **Reset everything**.

## Splash

The app opens on a splash page with the HANGORI logo, Hangori the Goblin and **Tap to start**. The tap starts the app and unlocks sound. Add `?nosplash` to the URL to skip it, as the end-to-end specs do.

## Sky

The background is a sky that follows your local clock. Day runs from 06:00 to 18:00 with a one-hour blend at each edge. At night it shows the moon in its current phase, computed on the device from the date. By day it shows a pale sun. **Settings, Look, Sky** can set it to Auto, Day or Night. No location is requested and nothing is fetched. With reduced motion turned on, the sky stays still.

## Fonts and credits

The Comic skin uses two fonts, both under the [SIL Open Font License 1.1](https://openfontlicense.org):

- **Bangers**, by The Bangers Project Authors.
- **Comic Neue**, by The Comic Neue Project Authors.

The licence texts are in `public/fonts/` (`Bangers-OFL.txt` and `ComicNeue-OFL.txt`). The `.ttf` files are self-hosted unmodified, taken from the `google/fonts` repository, which offers no `woff2` files. They are precached for offline use, and nothing loads from a font CDN.

## Set up

You need Node 20 or newer.

```
npm install
npx playwright install chromium   # only needed for the end-to-end tests
npm run dev                       # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build, with the service worker and manifest |
| `npm run preview` | Serve the production build |
| `npm run verify` | Lint, typecheck, unit and property tests |
| `npm run test:acceptance` | The meal-rule acceptance and property tests |
| `npm run e2e` | Playwright: every screen, plus the demo walk |

To install it as an app, serve the production build over `localhost` or HTTPS (`npm run build`, then `npm run preview`) and use your browser's install option. Live demo: https://hangori.vercel.app (installable, works offline).

To regenerate the screenshots in `docs/screenshots/`: set the environment variable `SCREENSHOTS=1` and run `npx playwright test e2e/screenshots.spec.ts`. Without it that spec is skipped, so a normal `npm run e2e` never rewrites tracked files.

## What is real and what is mocked

| Real | Mocked or not built |
|---|---|
| The meal rules: `evaluateMeal` passes all 58 acceptance tests, written before the code | Receipts: the Feed uses sample receipts built from synthetic fixtures. Camera capture and on-device reading are not wired in. The reading spike passed (17 of 20 receipts, `docs/spikes/receipt-extraction.md`), so it is next |
| The ledger: IndexedDB, serialised submits, a unique index on the receipt fingerprint, and the meal and its XP saved in one transaction | Deals: `fixtures/deals.json` behind a `DealsAdapter` interface. **Open in your food app** opens an in-app note, not another site |
| Companion levels, evolution stages and Halloween forms | The "demo account": a seeded local profile, not a login. No credentials exist anywhere |
| Offline use: checked against a production build with the network off (all five screens, all 16 deals, and a counted meal) | |
| Art: original pixel art made in Adobe Firefly, cleaned into true pixel sprites by `art-source/tools` | |
| Sounds and music: synthesized on the device with Web Audio, no audio files | |
| Haptics: the browser's `vibrate`, on devices that support it | |
| Skins and the splash: styled on the device, with the choice saved locally | |
| Moon phase: computed locally from the date, no network | |
| Sky: follows the local clock, no location or network | |

The rules themselves live in one place, `.kiro/steering/hangori-rules.md`, and this README does not repeat them.

## How the build used specs, steering and hooks

This project was built with Kiro, and the Kiro files are part of the repo.

**Steering** (`.kiro/steering/`) is what the agent reads on every run. `hangori-rules.md` holds the product rules that never bend: one meal per receipt, no XP from price, no gaming, no brand names in the UI. `product.md`, `tech.md` and `structure.md` hold the product, the stack and the folder layout, and `working-style.md` holds the working rules (one command at a time, ask before adding a package or changing a contract). `AGENTS.md` at the root applies the same boundaries to any coding agent. The rules did real work: the "no third-party brand names" rule became an end-to-end check, and the "XP never depends on price" rule became a property test.

**Specs** (`.kiro/specs/`) turn a goal into requirements, a design and tasks.
- `foundation` produced the PWA shell, the shared contracts and the synthetic fixtures.
- `demo-ready` (requirements in EARS form, a design with correctness properties, and tasks in waves) produced everything in this README. Each wave ended with lint and tests, then a commit that names the steering and spec files it used.
- The meal rules were built **test first**. The acceptance and property tests were committed in a separate session before any implementation existed (`tests/acceptance/`), and the implementation then passed all 58 unchanged. The tests were never edited to make them pass.

**Hooks** (`.kiro/hooks/`) are automatic guard rails:

| Hook | When it runs | What it does |
|---|---|---|
| `guard-contracts` | Before the agent writes a file | Blocks edits to `src/contracts/`, which change only through an approved request |
| `guard-dependencies` | Before the agent writes a file | Blocks edits to `package.json`, so packages stay on the approved list in `docs/speed.yml` |
| `meal-rules-tests` | After a file in `src/domain/meals/` or `tests/acceptance/` is saved | Runs the acceptance suite |
| `verify-after-task` | After a spec task finishes | Runs `npm run verify` |
| `demo-walk` | When you trigger it | Runs `e2e/demo-walk.spec.ts` |

`docs/kiro-journal.md` logs each run, and `docs/session-log/` holds the notes behind them.

## Project layout

```
src/contracts/        Shared Zod schemas and types (change only through a change request)
src/domain/meals/     The meal rules and the ledger (no React)
src/domain/companions/ Levels, stages and the roster (no React)
src/app/              Profile state, the deals adapter, the demo seed and sample receipts
src/features/         One folder per screen: companion, deals, feed, savings, settings
src/ui/               Pixel sprites, XP bar, evolution overlay, navigation, theme
src/juice/            Splash, sounds, music, haptics, sky, moon phase and comic callouts
fixtures/             Synthetic restaurants, deals and receipts
tests/acceptance/     Test-first meal-rule tests
e2e/                  Playwright: smoke tests, the demo walk, the screenshot generator
art-source/           Art sheets and the tools that cut them into the sprites in public/sprites/
.kiro/                Steering, specs and hooks
```

## Known limits

- Sample receipt times hang off a stored start time, and refresh after 12 hours. That keeps a repeated tap a true duplicate across a reload, and keeps the samples inside the 48-hour window.
- Several dev-tool packages carry audit findings that have no non-breaking fix. They are listed with a review date in `docs/speed.yml`.

## License

See `LICENSE`.
