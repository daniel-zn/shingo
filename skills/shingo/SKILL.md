---
name: shingo
description: Apply the Shingō 信号 industrial print design system (sci-fi industrial brutalism, two inks plus one coral signal, wide hard type, one 45° diagonal, big hard figures, EN with JP/FR accents) to a web or iOS interface. Use when building or reviewing any screen, component or page that should look like Shingō.
---

# Shingō 信号

Interfaces are **printed** on a striped ground like a two-ink screen print: wide hard type, one 45° diagonal, hazard bars, chevrons, big hard figures, stencil serials, mono telemetry and one coral signal per screen. Every screen exists in light and dark.

Source of truth, in this order: `README.md` (rules 1–22), `tokens/tokens.json`, `web/shingo.css`, `ios/Sources/ShingoKit/`. The gallery `dist/index.html` shows every piece; `dist/starter.html` is a complete page to copy and `dist/desk.html` (source `templates/desk.js`) a whole working app.

## Set up

**Web.** Link `shingo.css`, inline `shingo-sprite.svg` at the top of `<body>`, add `shingo-chart.js` (for charts) and `shingo-live.js` at the end. Call `shingo.mount(root)` after adding markup later. Put `class="tex"` on the root and `data-sg-live` on regions that get the live layer. Glyphs: `<svg><use href="#g-i-scan"/></svg>`.

**iOS.** Add `ios/` as a local Swift package, call `SGFont.register()` at launch, use `SG.*` colours (dynamic for both modes), `SGFont.*` type and the `SG*` views.

## Rules (hard constraints)

1. Two inks: ground (`--ground*`) and print (`--ground-hi`, `--sage*`). Plates are solid print with text knocked out in `--ink`. No third tone, no gradients, no white, no black.
2. One coral (`--coral`) block or primary action per screen, plus small active/fault states. Coral as text uses `--signal-text` (inside a print plate, `--signal-plate`; `.ticket`, `.dataplate` and `[data-plate]` set it).
3. Every diagonal rises "/" at 45°. Cuts top-left + bottom-right at 6/12/24. No `border-radius`, shadows, tilts, blur, textures or photos. Outline a cut element with `.cutline` (or `.chamfer`), never `border` plus `clip-path`: the clip eats the corner. Slanted runs stay inside the gutter.
4. Type: one family of our own, Shingo Grid, a cut-plate grotesque (a little wider than tall, corners cut top-left and bottom-right only). Heavy (weight 900) for display 40+, screen titles 32 and big figures; Bold (700–800) for subheads and inline wordmarks; Medium (600) for caps labels, buttons, chips and tabs; Shingo Grid Text for sentences (body copy, row labels, inputs), its italic for French asides and its bold for emphasis; Shingo Grid Stencil for serials and stamps (once per screen). IBM Plex Mono telemetry, BIZ UDGothic / Hiragino kanji. Never bring in another face for body text. Big numbers are big hard figures (`seg7()` / `SGReadout`): proportional when static, fixed cells when they tick (`live-*` / `tabular: true`), `.sg-num--tab` for columns. Never condensed or rounded fonts.
5. Utility screens follow the grammar: masthead `.u-hd` (code, title, ONE tag, span rule) → ONE hero → divider (`.hazard` system, ticks data, slash money/content) → `.u-body` → imprint `.u-foot`. Poster screens (launch, onboarding, lock, empty) compose freely.
6. One backdrop per screen (`<svg class="sg-bg"><use href="#g-bg-…"/></svg>` / `SGMonolith`). Default to a monolith: one oversized mass that bleeds off the edges, printed quietly in the stripe's own tone (ground-2 solid / half-tone, holes show the stripes), chosen by subject from the 22 in `tools/monoliths.py`. It should be felt before it is seen. Line compositions only as heroes or insets, never as a screen backdrop. Coral never draws guides, dashed outlines, frames or annotations; those print in `--ground-dim`. A content motif (`#g-m-*`) only if the subject has one.
7. States: `.state--ok` solid square, `--warn` hatch, `--fault` coral X, `--off` dim X, `--busy` marching hatch (`SGState`). Never colour alone.
8. Lists are spec tables (`.stable` / `SGSpecTable`) or focusable action lists (`.arow-list` + `.arow-head` + `.arow` / `SGActionList`, `SGActionSection`, `SGActionRow` — clipped cut-plate panel where active or keyboard/D-pad focused rows invert to print with a coral bar). Clock times are 12-hour, `9:41 AM`, never 24-hour (`.sg-mer` marker after big figures / `SGReadout(_:meridiem:)`; `shingo.clock()` / `SGClock` for strings); timers and durations keep `mm:ss`. Checkboxes `.xcheck`, radios `.dradio`, steppers `.stepper`, search `.search`, select `.selectf`, collapsible cards `details.disclosure` (`SGDisclosure`), verification/pairing codes `.codebox` (`SGCodeCallout`). Tactile control surfaces use `.sg-tile` (`SGActionTile`), `.sg-fader-plate` / `.sg-slider` (`SGFaderPlate` / `SGSlider`), `.sg-cluster` (`SGSplitCluster`), `.sg-rail` / `.sg-rail-track` / `.sg-rail-item` (`SGSelectorRail`) and `.sg-standby` (`SGStandbyCover`).
9. Color modes: `light`, `dark`, and warm low-blue `night` (`data-theme="night"` / `.mode-night` / `SG.Night` / `.sgThemeMode(.night)`). Full-color icons and media in Night mode take `.sg-night-filter` / `.sgNightFilter()` (sRGB multiplier `R 0.95, G 0.83, B 0.56`).
10. Notifications are telex (`.telex`, `window.shingo.telex()` / `SGTelex`) for timestamped feeds or cut-plate toasts (`.toast` / `SGToast`, coral left bar) for compact transient confirmations. Loading is hatch (`.skel--run` / `SGSkeleton`). No spinners, no shimmer.
11. Motion is never eased. Slides (tickers, marching hazard/hatch, the wipe band) move continuously and linearly; state changes (blinks, fills, pulses) use `steps()`. Text decodes from class-keeping glyph noise on arrival (titles → labels → data), on change (new values) and on touch (control labels); never paragraphs, inputs or readouts. Respect reduced motion.
12. English runs the UI. At most one Japanese accent (vertical tag `.sg-jp-v` or seal `.hanko`) and one French aside (`.sg-fr`, usually in the span rule) per screen. Use `tokens/lexicon.json`.
13. Larger screens keep the grammar and add a rail: `.con` with `.con-rail`, `-top`, `-kpi`, `-main`, `-side`, `-foot`; add `.con--fluid` for a real app so it reflows down to a phone.
14. Print furniture frames the sheet (README rule 19): `.xh` crosshairs and `.techframe`, `.rail` spec rails, `.spaced` word-spaced microtext, `.coords` coordinate stacks, `.vstamp` stamps, `.marktile` (the only coral furniture), `.dcall` data callouts, `.specgrid`, `.gbuild` glyph construction. Generators in `tools/print_kit.py`, SwiftUI in `SGPrint.swift`. Poster screens use it freely; utility screens on the imprint rule and in heroes.
15. Impressions (README rule 20): display type 40 px+ and figure readouts print solid by default, or screened (`.imp-screen`), as a keyline (`.imp-keyline`) or in the stripe tone (`.imp-tone`); SwiftUI `SGDisplayText(_:size:impression:)`. At most one line per screen that is not solid, and only where it means something (the missing thing as a keyline, a count behind as tone). Posters may stack them. Never for labels, body or controls.
16. Charts (README rule 21): `shingo.chart(el, spec)` or `data-chart` / `SGChart`, `SGRankedBars`, `SGHalftone`, `SGStateStrip`, `SGSpark`. Series are impressions in a fixed order (solid, screen, keyline, tone), never hues; a comparison is `print: 'tone'`. Coral only past the limit, else on the latest reading. Traces are stepped. One axis. More than four series: fold the rest into one, or use small charts side by side. Label simulated data as simulated.
17. Overlays (README rule 22): `shingo.dialog()` / `.sgDialog`, `.menu` + `data-menu` / `SGMenu`, `shingo.palette()` / `.sgCommandPalette`, `.keycap[data-hold]` / `SGHoldKey`. The page behind is hatched back; no scrim, blur or shadow. The safe answer first and focused; the button names the action. If a key prints HOLD, it must be held.
18. Keyboard: never remove a focus style. Cut plates show focus inside the plate; everything else outside, in `--signal-text`. Disabled controls keep a readable label.

## Build a screen

1. Decide the tier (poster or utility) and the subject.
2. Masthead: short code (`AX·01`), uppercase title, one tag, span rule `value ──── value`.
3. Hero: exactly one form (nested bar, readout, plate, scope, chevrons).
4. Divider by kind, then the body from kit parts only: `.u-label` group headers, `.stable` (`--tight` on phones), `.arow-list` / `.arow`, `.spec`, `.cells`, `.sigbars`, `.ticket` (`--line` beside a solid plate), `.nframe`, `.smx`, `.chamfer`, `.brackets`, `details.disclosure`, `.codebox`, `.toast`, `.btn--*`, `.tgl`, `.seg`, form set.
5. Imprint footer: wide-caps line, mono reference, barcode.
6. Pick the backdrop. Add the coral: one block or the primary action.

## Review checklist

- [ ] Light, dark, and (where supported) night modes checked (`data-theme="light"|"dark"|"night"`, `.mode-light` / `.mode-night`, SwiftUI previews).
- [ ] Exactly one coral block/primary action; coral text legible on light (`--signal-text`).
- [ ] No radius, shadow, gradient, image, tilt or texture; all diagonals "/".
- [ ] Only kit fonts; hero numbers as Shingo Grid figure readouts; at most one screened, keyline or tone line.
- [ ] Grammar order intact; one tag; one hero; one backdrop.
- [ ] State shapes, spec tables, telex and hatch used where relevant; every clock time 12-hour with AM or PM.
- [ ] Slides linear and continuous, state changes stepped, all off under reduced motion; no horizontal scroll at 390 px.
- [ ] Everything reachable and usable by keyboard; series told apart by impression; `node tools/audit.js` passes when working in this repo.

If a need is not covered, extrapolate from the alphabet (cut plate, tag, nested bar, slash, hazard, notch frame, hard X, diamond, chevrons, brackets, cell run, wedge) rather than importing a new style, then add it to `web/shingo.css`, `ShingoKit` and the gallery together.
