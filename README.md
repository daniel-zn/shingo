# Shingō 信号

*Shingō* is Japanese for "signal". It's an industrial interface system for iOS and the web. Interfaces are **printed** on a striped ground, like a two-ink screen print: wide hard type, one 45° diagonal, hazard stripes, chevrons, big hard figures, stencil serials and mono telemetry, with one coral signal per screen. English leads, with Japanese and French as accents. Every screen ships in light and dark.

![key art in both modes](docs/keyart.png)

Open `dist/index.html` in a browser for the full gallery: key art, the shape alphabet, content motifs, backdrops, 28 iPhone screens, widgets, components, instruments, the poster series, motion studies, patterns for any app, charts, overlays, a desktop console and language rules. Press ⌘K (or Ctrl K) to jump to any of them by name, class or SwiftUI view, and use the switch in the corner to flip modes.

Then open `dist/desk.html`: a relay desk that runs, with twelve simulated relays, live charts, faults to answer, drains and reroutes. It is made only from the kit.

## Art direction

One spec. Everything in the repo follows it, and anything new must too.

**Color**
1. **Two inks.** Print on ground, nothing else. Solid shapes (keys, cards, badges, tickets, bars, plates) are print ink with the text knocked out. There is no third tone.
2. **One signal.** Coral is the only extra ink: one block or one primary action per screen, plus the latest or active state. Switches turn on in print. Coral used as text takes `--signal-text`, a deeper coral on sage so small type stays legible. Inside a print plate (tickets, data plates, `[data-plate]`) the ground flips, so it takes `--signal-plate` instead; those plates set it for you. Coral never draws guides, dashed outlines, frames or annotations: construction marks and notes print in the dim ink (`--ground-dim`), and warnings are framed in print with a hazard spine.

**Shape**

3. **One angle, one direction.** Every diagonal rises left to right at 45°. Corner cuts sit top-left and bottom-right at 6, 12 or 24 pt. Nothing is tilted, textured, shadowed or rounded; device chrome is the only exception. A hairline follows the cut at an even weight, so an outlined plate is never open at its corners, and a slanted run (cells, slashes, steps) keeps its lean inside the gutter.
4. **The alphabet.** Twelve primitives make everything: cut plate, tag, nested bar (a solid bar with a slot), slash, hazard, notch frame, hard X, diamond, chevrons, brackets, cell run and wedge.
5. **Content motifs.** Where a screen has a subject, its shape comes from that subject, drawn by the same rules: lock tumblers, postage stamp, DIP switches, wind barbs, packet flow, cut fingerprint, compass rose, level meters and security microtext.
6. **Icons.** One family on a 24-unit grid with 2-unit strokes, square caps and miter joins.

**Type**

7. **Wide, short, hard.** One family of our own sets everything but telemetry and kanji. **Shingo Grid** is a cut-plate grotesque: the square, wide-shouldered skeleton Orbitron made familiar, with the system's own corners. Wherever a stroke turns a corner a round letter would curve through, the corner is cut at 45° the way every plate is cut: top-left and bottom-right only, so every cut in a line of type rises left to right. The other two corners, and every terminal, stay square. Diagonals run at 45° and end level on a short upright facet; B, 3 and 8 take a sawtooth waist (the same cut, the same direction); and the rule survives a half turn, so 6/9, b/q, d/p, n/u and M/W are each other rotated. It comes in three weights, a text cut and a stencil, all from one set of drawings:
   - **Heavy** (stems a quarter of the cap height) sets display 40+, screen titles 32 and big figures.
   - **Bold** sets subheads and inline wordmarks.
   - **Medium** sets labels, buttons, chips and tabs, in caps, tracked out as they get small.
   - **Text** sets sentences: body copy, row labels, messages and inputs. It is lighter, drawn on a narrower body (about square in the lowercase) and spaced more openly, with the same cuts. Its **italic** leans 1 in 5 to the right, the way every diagonal rises, and sets the French asides; its **bold** is for emphasis inside a sentence.
   - **Stencil** is the Heavy, bridged, for serials and stamps (once per screen). Every bridge is a slit on the same diagonal. The two corners the plate rule leaves square, top-right and bottom-left, are exactly the two a mitre can open "/", so where the plate is not cut the stencil opens it.

   Letters are about a tenth wider than tall, the cap height is 0.7 em, and bars are a shade lighter than stems so three-bar letters stay open. Telemetry is IBM Plex Mono and kanji BIZ UDGothic (Hiragino Sans on iOS). Nothing prints below 10 pt (tab labels 11 pt). Big numbers are Shingo Grid figures: proportional by default, tabular (`tnum`, `.sg-num--tab`) for columns, and readouts that tick give each digit a fixed cell. Never condensed, never rounded.

![Shingo Grid Heavy: the wordmark, the S on its construction guides and the specimen column](docs/dark/masthead.png)

**Layout**

8. **Two tiers.** Poster screens (launch, onboarding, lock screen, empty state, relay city, live activity) compose freely. Every other screen follows the grammar: masthead (micro-code, title, one tag, span rule) → one hero → divider → body → imprint footer (rule, wide-caps line, mono reference, barcode).
9. **Dividers by kind.** Hazard for system and safety screens, a tick ruler for data, a slash run for money and content.
10. **One backdrop per screen: a quiet monument.** Behind the content sits one oversized hard mass that bleeds off the edges: a **monolith**. It prints only in the stripe's own tone: the mass is the stripe filled in solid (ground-2), secondary parts in its half-tone, openings are real holes that show the stripes, and small cuts knock out to the ground. It should be felt before it is seen. No outlines, no ground-3, no layering beyond the mass and its cuts. Chosen by subject from 22: monolith, bulkhead, giant X, chevrons, zones, diamond, girder, aperture, segment, massing, ramp, pylon, dam, hangar, switchback, tag, nested bar, cells, brackets, silo, shutter and notch plate. The finer line compositions (tunnel, circuit traces, relays and the rest) survive only as heroes and insets, such as the dashboard tunnel and the briefing's traces, never as a screen backdrop. The same monoliths sit behind the console and the starter page.

**Imagery and motion**

11. **No pictorial scenes.** There is no photography and no illustrated or generated cities. Imagery comes from the shape system itself: backdrops, motifs and diagrams such as the relay network.
12. **Slides glide, states step.** Nothing is ever eased. Anything that travels sideways (tickers, marching hazard and hatch, the wipe band) moves continuously at an even, linear speed. Changes of state (blinks, cell fills, pulses, the radar sweep, text decode) step. Everything stays still when reduced motion is on.
13. **Live behaviour.** The interface behaves like a machine:
    - Information decodes from glyph noise. Each character locks in at its own random moment, the flicker is irregular, and no two decodes take the same time. Noise keeps each character's class (digits flicker through digits, capitals through hard capitals, kanji through kanji); punctuation and spaces never scramble, so the structure of a line holds while it resolves.
    - Decoding has three triggers. **Arrival:** a screen or section decodes top to bottom in three weights: titles (0.32–0.72 s), then labels, codes, column heads and buttons (0.16–0.38 s), then data such as span rules, spec values, table figures, states and imprint lines (0.2–0.52 s), staggered 18 ms apart. **Change:** a new value decodes (stepper, selected row, telex timestamp, HUD callout). **Touch:** buttons, keys, tabs and chips re-decode their label under the pointer (0.12–0.26 s).
    - Paragraphs, inputs, tickers, telex messages (they type instead) and figure readouts never decode.
    - Figure readouts re-render in place: timers count, counters climb, coordinates drift. Live readouts give each digit a fixed cell, so nothing jumps; static ones set on the figures' own widths.
    - Views change behind a hazard band that slides across on the diagonal at an even speed.
    - A HUD reticle snaps coral brackets and a callout to data under the pointer (on iOS, press and hold).
    - Tickers, marching hazard bars, busy states and loading hatch slide smoothly and loop without a seam.

    On iOS each shape has a feel: a hard tick for switches and tabs, a double tick for keycaps, a heavy throw for the rocker, rising steps for cell meters, an error pattern for alerts and a success pattern for sealed. Web: `web/shingo-live.js`. iOS: `SGLive.swift` (`SGHaptics`, `SGScrambleText`, `SGLiveCountdown`, `.sgHazardWipe`, `.sgHUD`).

**Language**

14. **English runs the interface.** Japanese (a vertical tag or a seal) and French (the span rule or fine print) appear at most once each per screen. All three stack only once per app, on the lock screen.

**Patterns**

15. **States have shapes.** Every system state has one fixed mark, in every app: nominal is a solid square, caution is hatched, fault is a coral X, offline is a dim X and syncing is a marching hatch. Never signal state by colour alone.
16. **Data is a spec sheet.** Lists are spec tables: coded columns (C-01…), a row index, tabular figures and the coral bar on the selected row. Form controls come from the alphabet: checkboxes are hard X boxes, radios are diamonds and steppers are cut keys. Clocks are 12-hour: a time of day prints as `9:41 AM` or `2 PM`, with no leading zero and never in 24-hour form; in a figure readout the AM or PM marker sits small on the baseline after the figures (`.sg-mer`). Timers, countdowns and durations are not clocks and keep `mm:ss` (`02:47`).
17. **The machine reports.** Notifications type in like a telex (state, message, timestamp; faults take a coral edge). Loading prints as drafting hatch that slides steadily, never a shimmer or a spinner.
18. **Beyond the phone.** Larger screens keep the grammar and add a rail: masthead across the top, readouts as the hero, the spec table as the body, a side panel for the selection, and the imprint plus ticker as the footer (see the Console section of the gallery).

**Print furniture**

19. **Every sheet is a technical print.** Around the content sits the furniture of a printed spec sheet: crosshairs pinning frames and rules, vertical spec rails, word-spaced microtext, a coordinate stack in the display face, version stamps, the coral mark tile, data callouts, a specimen column and the giant glyph construction on grid paper. Furniture prints in the print or dim ink; coral only fills the mark tile and at most one stamp per view. Poster screens and the gallery use it freely; utility screens carry it on the imprint rule and in heroes. Generators: `tools/print_kit.py`; SwiftUI: `SGPrint.swift`.

**Impressions**

20. **One ink, four impressions.** The print ink lands four ways. **Solid** is the default. Display type 40 pt and up, and figure readouts, may also print **screened** (`.imp-screen`: the 45° drafting hatch, a tint made the way print makes one), as a **keyline** (`.imp-keyline`: a hairline round the letter and nothing inside) or in the stripe's own **tone** (`.imp-tone`: ground-3, felt before it is read). The key art stacks the wordmark in the first three. A screen takes at most one line that is not solid, and uses it to mean something: the empty state prints the missing SIGNAL as a keyline. Anything that must be read at a glance, and all body text, labels and controls, stays solid. SwiftUI: `SGDisplayText(_:size:impression:)`.

**Data and overlays**

21. **A series is an impression.** One ink has no second hue to give, so the series of a chart are told apart the way rule 20 prints type, always in the same order: **solid** (what the chart is about), **screen**, **keyline**, then **tone** (what it is compared with: last week, a plan, the rest). A chart then survives a photocopier, colour blindness and all three modes. Coral marks one thing: the samples past the limit or, when there are none, the latest reading. Traces are stepped, because a sample holds until the next one; nothing is smoothed. A limit is a dashed rule with its name and number on it. A column's cut sits away from the edge that carries the value. Every chart reads out under the pointer and by arrow key, and turns into a table. A held or missing reading prints as a keyline, never as a guess.
22. **An overlay is a second sheet.** Nothing floats, so nothing casts a shadow or blurs what is behind it: the page is screened back with the 45° hatch in the ground ink, and a cut sheet lies on it. A dialog lists the answer that keeps things as they are first, gives it the focus, and names the action on its button ("Drain Lyon", not "OK"). A key that says HOLD 1 S has to be held for one second. Focus always shows: a ring outside a cut plate would be clipped with its corners, so it prints **inside**, in the plate's own text ink, and everything else takes a ring in `--signal-text`. A control out of service loses its ink, not its label.

| dashboard | interval timer | transfer | device |
|---|---|---|---|
| ![](docs/dark/screen-c.png) | ![](docs/dark/screen-r.png) | ![](docs/dark/screen-s.png) | ![](docs/light/screen-q.png) |

![instruments](docs/dark/instruments.png)

![patterns](docs/light/patterns.png)

![console](docs/dark/console.png)

| data | overlays |
|---|---|
| ![](docs/light/data.png) | ![](docs/dark/overlays.png) |

The relay desk (`dist/desk.html`), in service and after a relay fails:

![desk](docs/dark/desk.png)

![desk, traffic held](docs/light/desk-fault.png)

## Light, dark and night

| | ground (striped) | print | plates | signal |
|---|---|---|---|---|
| **Dark** | ink `#0b0b0a` | bone `#dcdfd5` | bone, text knocked out | coral `#ff715e` (text `#ff715e`) |
| **Light** | sage `#bcbfb4` | ink `#0f100d` | ink, text knocked out | coral `#ff715e` (text `#7a2013`) |
| **Night** | warm ink `#0d0b09` | parchment `#d6c29a` | parchment, text knocked out | muted coral `#ee6448` (text `#ee6448`) |

Every text ink reaches 4.5:1 on every surface it may print on, in all three modes; the pairs are listed in `tools/check_tokens.py` and the build fails if one drops below.

Use role tokens, never raw hex. Things printed on the ground use `--ground-*`: `--ground-hi` is the print and `--ground-dim` is secondary print. Things on plates use `--sage-*` and `--ink`. Force a mode on any web subtree with `.mode-light`, `.mode-dark`, or `.mode-night` (or `data-theme="light"|"dark"|"night"` on `:root`). In Night mode, full-color icons and media take `.sg-night-filter` (sRGB channel multiplier `R 0.95 · G 0.83 · B 0.56`) so blue glare recedes. On iOS, every `SG` colour follows the system appearance or `.preferredColorScheme`, with `SG.Night`, `SGPalette`, `.sgThemeMode(.night)` and `.sgNightFilter()` for Night mode.

| dark | light |
|---|---|
| ![](docs/dark/screen-c.png) | ![](docs/light/screen-c.png) |
| ![](docs/dark/screen-j.png) | ![](docs/light/screen-j.png) |

## What's here

```
tokens/tokens.json            colours (dark, light, night), type, geometry, screen grammar, rules
tokens/lexicon.json           EN / 日本語 / FR phrase list with readings
web/shingo.css                tokens + components + screen grammar (.u-*)
web/shingo-live.js            live layer: scramble, live readouts, hazard wipe, HUD reticle, telex, steppers, table rows, dialog, menu, command palette, hold keys
web/shingo-chart.js           charts: trace, columns, bars, halftone, strip, spark
templates/starter.src.html    a complete app page built only from the kit (source of dist/starter.html)
templates/desk.src.html, desk.js  the relay desk: a working app on the kit (source of dist/desk.html)
web/gallery.src.html          gallery source
web/partials/languages.html   the language section
tools/screens.py              regenerates the gallery screens from the grammar
tools/font.py                 draws Shingo Grid (Heavy, Bold, Medium, the Text cut with its italic and bold, and the Stencil) from one set of drawings: unions of bars and 45° strokes with the plate cuts taken out; TTF for iOS, WOFF2 for the web
web/fonts/                    ShingoGrid-Heavy, -Bold, -Medium, -Text, -TextItalic, -TextBold, -Stencil (WOFF2)
tools/print_kit.py            print furniture generators: crosshairs, rails, spaced microtext, coords, stamps, callouts
tools/posters.py              the second poster series (XP·07–12)
tools/monoliths.py            the monolith backdrops as polygon data (web symbols and SwiftUI are generated from it)
tools/build.py                glyphs, motifs, backdrops, key art, posters; builds dist/
tools/sections.py             the gallery's Data and Overlays sections
tools/check_tokens.py         fails the build if tokens.json, shingo.css and SGTheme.swift disagree, or if a text ink drops under 4.5:1
tools/audit.js                checks the rules by machine: source, built pages, keyboard focus, and the desk in use
tools/screenshot.js           renders every screen in both modes (preinstalled Playwright)
dist/index.html               the built, self-contained gallery
dist/shingo.css               the kit stylesheet for other apps (Shingo Grid from dist/fonts/, the rest from Google Fonts)
dist/fonts/                   the Shingo Grid WOFF2 files
dist/shingo-live.js           the live layer, standalone
dist/shingo-chart.js          the charts, standalone
dist/shingo-sprite.svg        every glyph, icon, motif and backdrop as <symbol id="g-…">
dist/starter.html             the starter page, built (open it next to shingo.css)
dist/desk.html                the relay desk, built (open it next to shingo.css and the two scripts)
tokens/shingo.tokens.json     the colour, dimension and font tokens in W3C DTCG format (generated)
skills/shingo/SKILL.md        instructions for an AI agent applying Shingō to a new app
CLAUDE.md                     repo conventions for agents working in this repo
assets/svg/*.svg              glyphs and icons (multi-colour ones as -dark/-light pairs)
ios/                          Swift package "ShingoKit" (iOS 17+), all colours dynamic
  Sources/ShingoKit/SGTheme.swift       SG colour tokens (dark/light + SG.Night + SGPalette + .sgNightFilter), SGFont, SGFace, font registration
  Sources/ShingoKit/SGControlPlates.swift  SGActionTile, SGFaderPlate (SGSlider), SGSplitCluster, SGStandbyCover, SGPlateButtonStyle
  Sources/ShingoKit/SGSelectorRail.swift   SGSelectorRail, SGSelectorRailItem (4-up swipeable cut-plate rail)
  Sources/ShingoKit/SGImpression.swift  SGDisplayText: display type solid, screened, keyline or tone; SGScreenFill, SGKeyline
  Sources/ShingoKit/SGShapes.swift      SGHardX, DiamondMark, ChamferRect, TagCut, Brackets, UnitPolygon (SignalBars deprecated alias → SGSignalBars)
  Sources/ShingoKit/SGTextures.swift    StripeField, Barcode, Spectrum, Scope
  Sources/ShingoKit/SGComponents.swift  SGBar, SGButtonStyle, SGToggleStyle, SGSegmented, SGChip, SGSlot, SGGroupLabel, SGTabBar
  Sources/ShingoKit/SGBackdrop.swift     SGBackdrop: eleven of the line backdrops
  Sources/ShingoKit/SGMonolith.swift     SGMonolith: all 22 monoliths (generated, do not edit)
  Sources/ShingoKit/SGLive.swift        SGHaptics, SGScrambleText, SGLiveCountdown, sgHazardWipe transition, sgHUD readout
  Sources/ShingoKit/SGScreen.swift      SGUtilityScreen, SGCode: the screen grammar
  Sources/ShingoKit/SGInstruments.swift  SGSegDisplay, SGCellMeter, SGSignalBars, SGRuler, SGSteps, SGIndexTabs, SGCaution, SGStamp, SGTicket, SGKeycapStyle, SGRockerStyle, SGDataPlate, SGSpecRow, SGMatrixCode, .printMarks(), SGColorBar, SGTicker, SGBootLog, SGLamps, SGBlueprint, SGCallout, SGWave
  Sources/ShingoKit/SGPatterns.swift    SGState, SGSpecTable, SGXCheckboxStyle, SGDiamondRadio, SGStepper, SGSearchField, SGTelex, SGSkeleton, SGToast, SGDisclosure, SGCodeCallout, SGActionList, SGActionSection, SGActionRow
  Sources/ShingoKit/SGChart.swift       SGChart (trace, columns, stacked), SGRankedBars, SGHalftone, SGStateStrip, SGSpark, SGImpressionSwatch
  Sources/ShingoKit/SGOverlay.swift     .sgDialog, SGMenu, .sgCommandPalette, SGHoldKey
  Sources/ShingoKit/SGLanguage.swift    VerticalText, Hanko, HazardBar, ChevronStack, YearSpan, ManifestoExample
  Sources/ShingoKit/Examples/           LaunchExample, DashboardExample, IntervalExample with light/dark #Previews
  Sources/ShingoKit/Resources/Fonts/    Shingo Grid (7 files, MIT) and IBM Plex Mono (SIL OFL)
docs/                         screenshots of every screen in docs/dark and docs/light
```

## Build the gallery

```bash
python3 tools/screens.py
```

```bash
python3 tools/build.py
```

```bash
node tools/screenshot.js docs
```

`build.py` also writes the standalone kit in `dist/`, regenerates `tokens/shingo.tokens.json` and runs the token check. `npm run build` does all of it in one go.

```bash
npm run audit
```

The audit opens the built pages in Chromium and checks what a machine can check: no easing, blur, soft shadow or round corner; no 24-hour time; no text under 10 px; no sideways scroll and nothing cut off at phone, tablet or desktop width; nothing that scrolls out of the keyboard's reach; nothing moving under reduced motion; every control named, reachable and visibly focused. Then it uses the relay desk the way a person would. It takes about fifteen seconds. Run one part with `node tools/audit.js source`, `pages`, `focus` or `use`.

## Apply Shingō to another app

The repo is built to be lifted into anything. Pick the route that fits.

**A web app**

1. Copy `dist/shingo.css`, `dist/fonts/`, `dist/shingo-live.js`, `dist/shingo-chart.js` (if you draw charts) and `dist/shingo-sprite.svg` into the app, keeping `fonts/` next to the stylesheet. Plex Mono and BIZ UDGothic come from Google Fonts; self-host them if you need to.
2. Inline the sprite once at the top of `<body>` (or fetch it and inject it), then use any glyph with `<svg><use href="#g-i-scan"/></svg>`.
3. Put `class="tex"` on the page or app root for the striped ground, and `data-sg-live` on any region that should get the live layer (decode, readouts, HUD, wipe). Phone screens use `.scr`, desktop consoles `.con` (`.con--fluid` drops the side panel under the body at 1000 px and turns the rail into a tab bar at 700 px). `data-decode-view` decodes any other element when it scrolls into view, `data-decode-change` decodes a value whenever its text changes, and `data-no-decode` opts a node out.
4. Start from `dist/starter.html`: a masthead, readout hero, hazard divider, spec table, chart, telex feed, form set, dialog, ⌘K palette and imprint, in every mode, responsive down to 390 px. For a whole application, read `templates/desk.js`.
5. Script hooks: `window.shingo.telex(stack, state, message, time)`, `window.shingo.clock(date)` (a 12-hour time string, `9:41 AM`, for telex timestamps), `window.shingo.wipe(el, fn)`, `window.shingo.scramble(region)` (the arrival decode), `window.shingo.decode(el, 'title'|'label'|'data'|'touch')` and `window.shingo.decodeOnChange(el)`. States are `ok`, `warn`, `fault`, `off` and `busy`. Call `shingo.mount(root)` after adding markup of your own; it wires only what is new.
6. Charts: `shingo.chart(el, { type: 'trace', title: 'Route latency', unit: 'ms', x: times, series: [{ name: 'Today', data }, { name: 'Last week', data: was, print: 'tone' }], limit: { name: 'Limit', value: 200 } })`, or the same object as JSON in `data-chart`. `push(values, label)` moves a trace on by one sample and `set(patch)` changes anything. Types: `trace`, `columns` (`stack: true`), `bars`, `halftone` and `strip`; `data-spark="1,2,3"` for a table cell.
7. Overlays: `shingo.dialog({ code, title, body, actions })` resolves to the chosen value, or `null` on Esc. `shingo.palette(items)` binds ⌘K and Ctrl K to a list of `{ group, label, hint, keys, words, run }`. `data-menu="id"` opens a `.menu` and fires `sg:menu`; `data-hold="1000"` makes a `.keycap` wait and fires `sg:hold`; a selected table row fires `sg:row`.

**Another design tool or platform**

Import `tokens/shingo.tokens.json` (W3C DTCG) into Figma Tokens/Tokens Studio, Style Dictionary or similar. `tokens/tokens.json` has the full spec beyond colour: type scale, geometry, grammar, motion and rules.

**An iOS app**

Add `ios/` as a local Swift package (see below). Every web pattern has a SwiftUI counterpart in the map.

**An AI agent**

Point the agent at `skills/shingo/SKILL.md`. It holds the rules in checklist form, the component vocabulary and the review steps.

**Make it yours**

- **Brand.** The examples use the placeholder brand AXIOM (marks `AX·09`, "Axiom signal systems"). Replace the name, the masthead codes and the imprint line. Keep the format: a short code, a wide-caps line and a mono reference.
- **Signal colour.** Coral is the one extra ink. To rebrand it, change `--coral`, `--coral-deep`, `--signal-text` and `--signal-plate` in `tokens/tokens.json`, `web/shingo.css` and `SGTheme.swift`, then run the build; the token check fails until all three agree. Keep it a single warm, saturated ink that reads on both grounds.
- **Content.** Pick a backdrop, a divider and (if the subject has one) a motif for each screen from the lists in the rules. Write English first, then add at most one Japanese and one French accent per screen from `tokens/lexicon.json`.

**Checklist for any new screen**

- [ ] Works in light and dark (`data-theme`, `.mode-light` / `.mode-dark`, or SwiftUI appearance).
- [ ] One coral block or primary action; coral text uses `--signal-text`.
- [ ] Every diagonal is "/"; cuts top-left and bottom-right; no radius, shadow, tilt or texture.
- [ ] Wide type only; big numbers are Shingo Grid figure readouts; at most one display line that is not solid.
- [ ] Utility screens follow the grammar: masthead → hero → divider → body → imprint.
- [ ] States use the state shapes; lists are spec tables; loading is hatch; clock times are 12-hour (`9:41 AM`).
- [ ] Slides are continuous and linear, state changes step, nothing eases, and everything stops under reduced motion.
- [ ] Chart series are impressions in the fixed order; coral only past the limit or on the latest reading.
- [ ] Everything works from the keyboard, focus shows on every control, and `npm run audit` passes.


## Use in an iOS app

1. In Xcode, go to File › Add Package Dependencies › Add Local… and pick the `ios/` folder.
2. Register the fonts once at launch:
   ```swift
   import ShingoKit
   @main struct MyApp: App {
       init() { SGFont.register() }
       var body: some Scene { WindowGroup { DashboardExample() } }
   }
   ```
3. Build screens on the grammar:
   ```swift
   SGUtilityScreen("Protected", span: (Text("since 8:14 AM"), Text("lis-04")), tag: .japanese("保護中")) {
       SGBar(height: 100, bleed: .leading, progress: 0.82).frame(width: 270)
   } content: {
       Toggle("Kill switch", isOn: $on).toggleStyle(SGToggleStyle())
       Button("Disconnect") {}.buttonStyle(SGButtonStyle(.print))
   }
   ```
4. For static art, drag `assets/svg/*.svg` into an asset catalog and tick **Preserve Vector Data**. Single-colour glyphs render as template images, so tint them in code. For multi-colour ones (`scope`), set Appearances to Any/Dark and drop the `-light` file into Any and the `-dark` file into Dark.

## Web → SwiftUI map

| Web | SwiftUI | Notes |
|---|---|---|
| `.tex`, `.facet` | `StripeField(facets:)` | two flat inks, hard edge, 45° "/", 6 pt period |
| `.sg-bg` + `#g-bg-{monolith}` | `SGMonolith(.bulkhead)` | generated from `tools/monoliths.py` |
| `.u`, `.u-hd`, `.u-hero`, `.hazard`, `.u-body` | `SGUtilityScreen` | the screen grammar |
| `.bar` (+ `--bleed-r`) | `SGBar(height:bleed:progress:)` | band 16%, cut 42% of height |
| `#g-x-line` / `#g-x-solid` | `SGHardX()` stroke / fill | square-cut ends |
| `#g-mark` | `DiamondMark()` with `eoFill` | |
| `.chamfer`, `.cut`, `.cutline` | `.chamferFrame()`, `ChamferRect` (`strokeBorder`) | cuts 6 / 12 / 24; `.cutline` is a cut hairline on a single element |
| `.brackets` | `.brackets()`, `Brackets` | HUD corners |
| `.slab-cut` | `TagCut` | the coral tag slab |
| `.hazard` | `HazardBar` | |
| `.btn--*` | `SGButtonStyle(.print/.signal/.plate/.ink/.ghost)` | 48 pt, cut 10 |
| `.tgl` | `SGToggleStyle()` | |
| `.seg` | `SGSegmented` | |
| `.slot`, `.yearspan`, `.barcode` | `SGSlot`, `YearSpan`, `Barcode` | |
| `#g-spectrum`, `#g-scope` | `Spectrum`, `Scope(sweep:)` | the sweep is hatched, not tinted |
| `seg7()` → `.sg-fig` (`.live-down` / `.live-up` fixed cells), `.cells` (`--slim`, `--tall`), `.sigbars`, `.ruler` | `SGReadout` (`tabular:`), `SGCellMeter(size:)`, `SGSignalBars`, `SGRuler` | readouts and levels |
| `.sg-mer`, `window.shingo.clock(date)` | `SGReadout(_:meridiem:)`, `SGClock.string(_:)` | 12-hour clocks: the AM / PM marker and the time string |
| `.steps`, `.itabs`, `.caution`, `.stamp` | `SGSteps`, `SGIndexTabs`, `SGCaution`, `SGStamp` | |
| `.ticket` (`--line`), `.keycap`, `.rocker`, `.dataplate` | `SGTicket(outlined:)`, `SGKeycapStyle`, `SGRockerStyle`, `SGDataPlate` | |
| `.marks`, `.colorbar`, `.ticker`, `.bootlog`, `.lamps` | `.printMarks()`, `SGColorBar`, `SGTicker`, `SGBootLog`, `SGLamps` | |
| `.callout`, `.blueprint`, `#g-wave`, `#g-matrix` | `SGCallout`, `SGBlueprint`, `SGWave`, `SGMatrixCode` | |
| `.xh`, `.techframe`, `.rail`, `.spaced` | `SGCrosshair`, `.sgTechFrame()`, `SGRail`, `SGSpacedText` | print furniture |
| `.coords`, `.vstamp`, `.marktile`, `.dcall`, `.specgrid`, `.gbuild` | `SGCoordStack`, `SGVersionStamp`, `SGMarkTile`, `SGDataCallout`, `SGSpecGrid`, `SGGlyphBuild` | print furniture |
| `.imp-screen`, `.imp-keyline`, `.imp-tone` | `SGDisplayText(_:size:impression:)` (`SGScreenFill`, `SGKeyline`) | the four impressions; display type 40 pt+ |
| `.state--ok/warn/fault/off/busy` | `SGState(.nominal/.caution/.fault/.offline/.syncing)` | one shape per state |
| `.smx` (`.warn`, `.fault`, `.off`) | `SGStatusMatrix`, `SGStateMark` | the same shapes in a two-column matrix |
| `.stable` (`--tight`) | `SGSpecTable` (`selection:` or read-only) | coded columns, coral bar on selection; read-only initializer drops the index and codes for a short list on a phone |
| `.xcheck`, `.dradio`, `.stepper` | `SGXCheckboxStyle`, `SGDiamondRadio`, `SGStepper` | the form set |
| `.search`, `.selectf` | `SGSearchField`, `Picker` in a `ChamferRect` frame | |
| `.telex`, `window.shingo.telex()` | `SGTelex` | types in; faults buzz |
| `.skel` | `SGSkeleton` | drafting hatch |
| `.mode-night`, `[data-theme="night"]`, `.sg-night-filter` | `SG.Night`, `SGPalette`, `.sgThemeMode(.night)`, `.sgNightFilter()` | warm low-blue night palette + RGB media/icon filter (`0.95, 0.83, 0.56`) |
| `.sg-tile` (`.sg-tile--signal`) | `SGActionTile`, `SGPlateButtonStyle` | tactile grid cut-plate tile with serial code, icon slot, stepped press inversion |
| `.sg-fader-plate` (`.sg-slider`) | `SGFaderPlate` (`SGSlider`) | linear cut-plate slider with reticle thumb, scale ticks, tap-to-mute coral badge |
| `.sg-cluster` | `SGSplitCluster` | 52% primary top cut-plate over two 48% secondary plates, 6 px gutter |
| `.sg-standby` (`.sg-standby--night`, `--full`) | `SGStandbyCover` | dimmed dark/night diagonal-stripe standby cover, 12-hour clock, optional coral alert |
| `.sg-rail`, `.sg-rail-track`, `.sg-rail-item` | `SGSelectorRail`, `SGSelectorRailItem` | continuously swipeable 4-up cut-plate tile rail with active coral block + shape bar, edge ticks, 3 px scroll track |
| `.toast` | `SGToast` | compact cut-plate transient notice with coral left bar |
| `details.disclosure` | `SGDisclosure` | collapsible cut-plate card with mechanical `▸`/`▾` marker |
| `.codebox` | `SGCodeCallout` | framed cut-plate pairing / verification code in wide tabular figures |
| `.arow-list`, `.arow-head`, `.arow` | `SGActionList`, `SGActionSection`, `SGActionRow` | clipped scrollable cut-plate panel; active/focused row inverts to print + coral bar |
| `shingo.chart()`: `trace`, `columns`, `stack` | `SGChart(_:_:unit:x:series:limit:)` | series print as impressions; drag to read; VoiceOver audio graph |
| `bars`, `halftone`, `strip`, `data-spark`, `.ck` | `SGRankedBars`, `SGHalftone`, `SGStateStrip`, `SGSpark`, `SGImpressionSwatch` | |
| `shingo.dialog()`, `.dlg` | `.sgDialog(isPresented:code:title:message:actions:)` | the page under it is hatched back |
| `.menu` + `data-menu` | `SGMenu` | an action list under its control |
| `shingo.palette()`, `.cmdk` | `.sgCommandPalette(isPresented:commands:)`, `SGCommand` | ⌘K with a hardware keyboard |
| `.keycap[data-hold]` | `SGHoldKey` | fills evenly, fires at the end |
| decode (`data-decode-view`, `data-decode-change`, `data-no-decode`), `.live-*`, `.sg-wipe`, `.sg-hud` | `SGScrambleText(_:weight:delay:)`, `SGLiveCountdown`, `.sgHazardWipe`, `.sgHUD` | the live layer |

## Three languages

- **English** runs the interface: every action, label and number.
- **日本語** adds texture: vertical captions (`.sg-jp-v` / `VerticalText`), hanko seals (`.hanko` / `Hanko`) and display kanji. At most one per screen, and never the only label on a control.
- **Français** is the aside: italic notes in the span rule, dates, pull quotes and fine print (`.sg-fr` / `.sgFR()`). At most one per screen.

Every phrase, with its Japanese reading, is in `tokens/lexicon.json`. These are drafts: have native speakers check them before release.

## Origins

Shingō started from two references: a sage and coral poster (palette, striped ground, layered forms, right-aligned telemetry) and a trilingual technical print (wide industrial type, hazard bars, chevrons, barcodes, three languages). Later references added field-operations print (status matrices, redaction, ID plates) and a construction-guide poster (an exploded X, guides, city data over a photo). Earlier rounded forms from the first poster have been retired. The first title face, a light, very wide octagonal design, has been retired too: Shingo Grid was drawn again as the cut-plate face above, so the type finally obeys the system's own first shape rule. Orbitron (as Shingo Signal), Saira Stencil One and Anybody, which set subheads, labels, serials and body text until then, gave way to the new face's lighter weights, its stencil and its text cut, so the system now speaks in one voice; all three remain in the history if you want them back. Before the text cut was drawn, eleven open-licensed faces were set against it in the same paragraph: the squarish ones (Chakra Petch, Saira, Tomorrow) round their corners and the cut ones (Oxanium, Tektur) cut all four, so none could follow rules 3 and 7.

## SwiftUI coverage

ShingoKit covers the tokens (dark, light and night + night filter), type and its four impressions, alphabet shapes, components, control plates (action tiles, linear fader plate, split control cluster, standby cover, swipeable selector rail), instruments, icons, the screen grammar, all 22 monoliths, eleven line backdrops, the live layer (scramble, countdowns, wipe, HUD, haptics) and the patterns (states, spec table, form set, search, telex, skeleton, toast, disclosure plate, code callout, action list), charts and overlays (dialog, menu, command palette, hold key). Web-only so far: the motifs, six of the backdrops, the ops furniture, constructed type, the relay network diagram, the posters and the console layout.

## Fonts

- **Shingo Grid** is drawn in this repo by `tools/font.py`, MIT licensed with the rest of the repo. Every glyph is a union of bars, stems and 45° strokes with the plate cuts taken out (skia-pathops), on whole font units, so every edge is level, upright or exactly 45°. One set of drawings makes every weight: positions are shared, strokes come from the weight's row in `WEIGHTS`, and details that follow the stroke (notches, points, accents) scale with it.

  | | stem | bar | diagonal | the O | bearing | web weights it answers | iOS name |
  |---|---|---|---|---|---|---|---|
  | **Heavy** | 170 | 148 | 158 | 770 | 52 | 850–900 | `ShingoGrid-Heavy` |
  | **Bold** | 142 | 128 | 134 | 760 | 60 | 650–849 | `ShingoGrid-Bold` |
  | **Medium** | 120 | 112 | 116 | 750 | 68 | 100–649 | `ShingoGrid-Medium` |
  | **Text** | 104 | 92 | 98 | 640 | 70 | family `Shingo Grid Text`, 100–599 | `ShingoGrid-Text` |
  | **Text Italic** | the Text, sheared 1 in 5 | | | | | `Shingo Grid Text`, italic | `ShingoGrid-TextItalic` |
  | **Text Bold** | 140 | 124 | 132 | 650 | 62 | `Shingo Grid Text`, 600–900 | `ShingoGrid-TextBold` |
  | **Stencil** | the Heavy, bridged by 84-unit slits | | | | | its own family, `Shingo Grid Stencil` | `ShingoGrid-Stencil` |

  1000 units per em, cap height 700, x-height 540, ascenders 740, descenders −190. The plate cut is 150 deep in the Heavy (142 and 134 in the lighter weights), with the inner corner cut to match so a stroke keeps its weight round the turn. The Medium sets caps at 10 to 13 px, so its bars stay close to its stems. The Text cut reads in sentences at 13 to 20 px: its lowercase o is 530 wide on a 540 x-height, widths that do not follow from the O (dashes, the m, the ampersand) are scaled to its body, and apostrophes sit close so l’été and I’ll hold together. Stems stand about a stem apart in the Heavy and open up as the weight drops; spacing is optical (each side gets the base bearing minus part of the white it already holds), and the few pairs that cannot reach are kerned (LT, LY, TJ, P., 3/8…). Being square-shouldered, the face needs none of the classic diagonal pairs.
- Every cut covers ASCII in full, A–Z and a full lowercase (a two-storey a; n, u, m and w cut like the capitals), figures, punctuation, arrows (← ↑ → ↓), ◆, №, primes, guillemets, € $ %, the accented capitals and lowercase for English, French and Portuguese, and Œ œ Æ æ ø; anything else (ß, ™, ©) falls through to the system sans. The figures share one body width and the capitals' rules: a slashed zero whose slash runs between the two square corners, a 1 with a flag cut right through, a closed 4 on a 45° stroke, a straight 7. The S and the 5 are cut at their extremes and square at the waist; the 2 is square at its extremes and cut at both waist turns, so its neck runs "/". Tabular alternates (`tnum`) share one advance, and the tabular 1 stands on a foot so it fills its cell. The gallery's Components section has an audit card with every cut and every character, read from the font file.
- **Spacing** is optical: open sides sit closer than straight stems. Two arms at the same height would then close into one bar (ET, CT, TT, LS), so `clearance()` measures the narrowest white between every two letters and the font kerns each pair up to a floor of 1.2 bearings.
- **The stencil** carries capitals and figures; lowercase sets in the capitals. A square corner where a bar and a stem join is opened by a mitre slit through its inner corner; a glyph no mitre reaches is bridged once (across the H's crossbar, the stem of I K T Y, the falling stroke of M N V W X, a bar of F Z 4 7); the zero's slash floats clear of its frame. Letters keep the Heavy's spacing, so a bridge never shifts a line.
- IBM Plex Mono is licensed under the SIL Open Font License 1.1 (licence text next to the font in `ios/Sources/ShingoKit/Resources/Fonts/OFL-IBMPlexMono.txt`). You may bundle it in an app; keep the licence text with it.
- Japanese uses Hiragino Sans, which ships with iOS, and BIZ UDGothic on the web. BIZ UDGothic isn't bundled because it's 4 MB.
- Rebuilding the fonts needs `pip install fonttools brotli skia-pathops`.


## Licence

The code, tokens, artwork and docs are MIT licensed (see `LICENSE`). The bundled fonts keep their own SIL Open Font License.
