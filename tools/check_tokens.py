"""Verify the three sources of colour truth agree:
tokens/tokens.json  ·  web/shingo.css  ·  ios/Sources/ShingoKit/SGTheme.swift
and that every ink is legible on every surface it is allowed to print on (WCAG AA, 4.5:1).
The ground is striped, so an ink on it must clear both stripes, not just the darker one.

    python3 tools/check_tokens.py      (also runs at the end of tools/build.py)

Exits non-zero and lists every mismatch. Change a colour in all three places, or not at all.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent

# CSS custom property → SG Swift name
SWIFT = {"ground": "ground", "ground-2": "ground2", "ground-3": "ground3", "on-ground": "onGround", "ground-hi": "groundHi",
         "ground-dim": "groundDim", "sage": "sage", "sage-hi": "sageHi", "sage-lo": "sageLo", "sage-line": "sageLine",
         "sage-ghost": "sageGhost", "ink": "ink", "ink-dim": "inkDim", "coral": "coral", "coral-deep": "coralDeep",
         "signal-text": "signalText", "signal-plate": "signalPlate"}


# surface → the inks that may set text on it. ground-dim and signal-text stay off ground-3: a half-tone takes the body ink.
PRINTS = {"ground": ("on-ground", "ground-hi", "ground-dim", "signal-text"),
          "ground-2": ("on-ground", "ground-hi", "ground-dim", "signal-text"),
          "ground-3": ("on-ground", "ground-hi"),
          "ground-hi": ("ground", "ink-dim", "signal-plate"),
          "sage-hi": ("ink", "ink-dim", "signal-plate"),
          "coral": ("ink-fixed",)}
AA = 4.5


def luminance(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * r + .7152 * g + .0722 * b


def contrast(a, b):
    hi, lo = sorted((luminance(a), luminance(b)), reverse=True)
    return (hi + .05) / (lo + .05)


def legibility(tok):
    """Every ink × surface pair in every mode: returns (failures, pairs checked, the tightest pair)."""
    bad, n, low = [], 0, (99, "")
    for mode in ("dark", "light", "night"):
        inks = {**tok[mode], "ink-fixed": "#0d0b09" if mode == "night" else "#0c0c0a"}
        for surface, texts in PRINTS.items():
            for ink in texts:
                r = contrast(inks[ink], inks[surface])
                n += 1
                low = min(low, (r, f"{ink} on {surface}, {mode}"))
                if r < AA:
                    bad.append(f"contrast {mode}: --{ink} on --{surface} is {r:.2f}:1, needs {AA}")
    return bad, n, low


def css_block(css, selector):
    m = re.search(re.escape(selector) + r"\s*\{([^}]*)\}", css)
    return dict(re.findall(r"--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})", m.group(1))) if m else {}


def swift_colors(src):
    out = {"dark": {}, "light": {}, "night": {}}
    night_m = re.search(r"public enum Night\s*\{([^}]*)\}", src, re.S)
    if night_m:
        for name, h in re.findall(r"static let (\w+)\s*=\s*Color\(hex: 0x([0-9A-Fa-f]{6})\)", night_m.group(1)):
            out["night"][name] = "#" + h.lower()
        src = src[:night_m.start()] + src[night_m.end():]
    for name, a, b in re.findall(r"static let (\w+)\s*=\s*Color\(light: 0x([0-9A-Fa-f]{6}), dark: 0x([0-9A-Fa-f]{6})\)", src):
        out["light"][name], out["dark"][name] = "#" + a.lower(), "#" + b.lower()
    for name, h in re.findall(r"static let (\w+)\s*=\s*Color\(hex: 0x([0-9A-Fa-f]{6})\)", src):
        out["light"][name] = out["dark"][name] = "#" + h.lower()
    return out


def main():
    tok = json.loads((ROOT / "tokens" / "tokens.json").read_text())["color"]
    css = (ROOT / "web" / "shingo.css").read_text()
    sw = swift_colors((ROOT / "ios" / "Sources" / "ShingoKit" / "SGTheme.swift").read_text())
    blocks = {
        "dark": [":root, .mode-dark"],
        "light": [".mode-light", ':root[data-theme="light"]'],
        "night": [".mode-night", ':root[data-theme="night"]'],
    }
    errs = []
    for mode in ("dark", "light", "night"):
        for k, v in tok[mode].items():
            if k.startswith("$"):
                continue
            v = v.lower()
            for sel in blocks[mode]:
                got = css_block(css, sel).get(k)
                if got is None and mode == "light" and sel != ".mode-light":
                    continue  # light overrides only restate what changes
                if got is None:
                    errs.append(f"css {sel}: --{k} missing (tokens {v})")
                elif got.lower() != v:
                    errs.append(f"css {sel}: --{k} {got} ≠ tokens {v}")
            name = SWIFT.get(k)
            if name and name in sw[mode] and sw[mode][name] != v:
                errs.append(f"swift SG.{name} ({mode}) {sw[mode][name]} ≠ tokens {v}")
            elif name and name not in sw[mode]:
                errs.append(f"swift SG.{name} ({mode}) missing")
    unreadable, pairs, low = legibility(tok)
    errs += unreadable
    if errs:
        print("token check FAILED:\n  " + "\n  ".join(errs))
        sys.exit(1)
    print("token check ok: tokens.json = shingo.css = SGTheme.swift (dark, light, night)")
    print(f"legibility ok: {pairs} ink/surface pairs at AA; tightest {low[0]:.2f}:1 ({low[1]})")


if __name__ == "__main__":
    main()
