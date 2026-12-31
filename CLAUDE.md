# Shingō repo conventions

Shingō 信号 is an industrial print design system for iOS and the web. The art direction in `README.md` (rules 1–22) is binding for every change. `skills/shingo/SKILL.md` is the condensed version for applying it.

## Layout

- `web/shingo.css` — tokens + every component. `web/shingo-live.js` — the live layer: decode, readouts, telex, dialog, menu, palette, hold keys; `mount(root)` wires later content. `web/shingo-chart.js` — charts.
- `web/gallery.src.html` + `web/partials/` — gallery source with `<!--@…-->` placeholders.
- `tools/screens.py` — writes the 28 phone screens into the gallery source.
- `tools/font.py` — draws Shingo Grid, the system's one type family: Heavy (display, titles, figures), Bold (subheads), Medium (labels), the Text cut with its italic and bold (body copy, French asides) and the Stencil (serials, stamps), all from one set of drawings (a cut-plate grotesque: cuts top-left and bottom-right only; built with skia-pathops). Each cut's strokes are a row in `WEIGHTS` and the files it ships are listed in `CUTS`; details that follow the stroke go through `F.t()`, widths that do not follow from the O through `F.w()`. `tools/print_kit.py` and `tools/posters.py` read the Heavy's numbers, so guides stay true. Run it after changing a glyph, then the build.
- `tools/print_kit.py` — print furniture generators (used by build.py and screens.py). `tools/posters.py` — poster series XP·07–12.
- `tools/monoliths.py` — the monolith backdrops as polygon data; build.py turns it into `#g-bg-*` symbols and `SGMonolith.swift` (generated).
- `tools/build.py` — glyphs, backdrops, motifs, posters, patterns, console; writes `dist/` (gallery + standalone kit) and `tokens/shingo.tokens.json`; runs `tools/check_tokens.py`.
- `tools/sections.py` — the gallery's Data and Overlays sections, with seeded sample data.
- `tools/audit.js` — the rules, checked by machine on the built pages, plus the relay desk in use.
- `templates/starter.src.html` — the starter page (built to `dist/starter.html`). `templates/desk.src.html` + `desk.js` — the relay desk, a working app made only from the kit (built to `dist/desk.html`).
- `ios/Sources/ShingoKit/` — SwiftUI package; mirrors the web kit (see the Web → SwiftUI map).
- `tokens/tokens.json` — the spec in data form. `tokens/lexicon.json` — EN/JP/FR phrases.

## Commands

```bash
python3 tools/screens.py && python3 tools/build.py
```

```bash
node tools/audit.js
```

```bash
node tools/screenshot.js docs 1
```

`dist/` and `docs/` are generated: rebuild, never hand-edit. Playwright and Chromium are preinstalled in cloud sessions.

## Rules for changes

- Colours live in three places: `tokens/tokens.json`, `web/shingo.css`, `ios/Sources/ShingoKit/SGTheme.swift`. Change all three; the build fails otherwise.
- New pieces go into CSS, SwiftUI and the gallery together, and must work in light and dark.
- Keep CSS braces balanced; one broken `@media` swallows everything after it.
- Outline cut shapes with `.cutline` or `.chamfer` (iOS: `ChamferRect().strokeBorder`), not `border` + `clip-path`, which leaves the cut corners open. The striped ground is a `background-image`: set `background-color`, not `background`, on anything that should keep it.
- Never ease. Slides are continuous and linear, state changes are stepped; respect `prefers-reduced-motion` / `accessibilityReduceMotion`.
- Type cuts follow the plates: top-left and bottom-right only. A new glyph that needs a curve gets that cut or a square corner, never a cut that runs the other way.
- A glyph is drawn once for every weight: give positions as they are and put anything that should thin with the stroke through `F.t()`. Pairs are kept apart by `clearance()`, which measures the white between every two letters and kerns up to a floor (`CLEAR`, in bearings); `KERN` only holds pairs tightened by hand. After a change, check the Heavy against the lighter weights and the stencil's bridges (`stencil()` lists them per glyph).
- Font weights on the web pick the cut: 100–649 Medium, 650–849 Bold, 850–900 Heavy. Anything set in `--f-display` asks for 900. Sentences use `--f-sans` (Shingo Grid Text: 100–599 regular, 600–900 bold, italic for French).
- Display type may print screened, keyline or tone (`.imp-*`, rule 20); at most one such line per screen, never for text that must be read at a glance.
- Clock times are 12-hour (`9:41 AM`, `2 PM`; `.sg-mer` for the marker beside big figures, `shingo.clock()` / `SGClock` for strings). Never write a 24-hour time. Timers, countdowns and durations keep `mm:ss`.
- Text inks have to reach 4.5:1 on every surface listed in `PRINTS` (`tools/check_tokens.py`); the build fails otherwise.
- A chart series is an impression in the fixed order, never a hue (rule 21). A ring outside a `clip-path` is clipped away: print focus inside the plate (rule 22).
- Setting `display` on a class that is also a popover or a `hidden` element shows it when it is closed; pair it with a `:not(:popover-open)` or `[hidden]` rule.
- After a visual change, rebuild, run the audit, screenshot both modes and look at the result before committing.
- The Swift sources have not been compiled in CI (no toolchain here); keep to iOS 17 SwiftUI API.
