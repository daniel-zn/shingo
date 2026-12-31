"""Gallery sections 06 Data and 07 Overlays (used by build.py).

The readings are simulated, from a fixed seed, so a rebuild changes nothing.
"""
import html
import json
import random

DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def _hour(h):
    """A time of day, 12-hour (repo rule)."""
    return f"{(h + 11) % 12 + 1} {'AM' if h % 24 < 12 else 'PM'}"


def _clock(m):
    return f"{(m // 60 + 11) % 12 + 1}:{m % 60:02d} {'AM' if m // 60 % 24 < 12 else 'PM'}"


def _chart(spec, style=""):
    data = html.escape(json.dumps(spec, ensure_ascii=False, separators=(",", ":")), quote=True)
    return f'<figure class="chart"{f" style={chr(34)}{style}{chr(34)}" if style else ""} data-chart="{data}"></figure>'


def _card(title, code, text, demo, wide=False, src=None, style="display:block"):
    copy = f' data-src="{html.escape(src, quote=True)}"' if src else ""
    return (f'    <div class="inst{" inst--wide" if wide else ""}"><h3><span>{title}</span><span>{code}</span></h3><p>{text}</p>\n'
            f'      <div class="demo" style="{style}"{copy}>{demo}</div></div>')


def _latency(rng, n=48):
    """Route latency, one sample per half hour: a quiet line, a fault in the evening, a reroute."""
    now, was = [], []
    for i in range(n):
        busy = 14 if 17 <= i <= 40 else 0
        v = 96 + busy + rng.randint(-7, 9)
        if 30 <= i <= 35:
            v = [168, 224, 262, 248, 231, 176][i - 30] + rng.randint(-4, 4)
        now.append(v)
        was.append(104 + busy + rng.randint(-9, 9))
    return now, was


def _traffic(rng):
    """Packets carried, by weekday and hour, in thousands."""
    out = []
    for d in range(7):
        week = 1 if d < 5 else .42
        row = []
        for h in range(0, 24, 2):
            day = max(0, 1 - abs(h - (13 if d < 5 else 16)) / 9)
            row.append(round(4 + 88 * week * day * day + rng.uniform(0, 6) * week, 1))
        out.append(row)
    return out


def data():
    rng = random.Random(2611)
    now, was = _latency(rng)
    trace = {"type": "trace", "title": "Route latency", "unit": "ms", "note": "24 h, simulated", "x": [_clock(i * 30) for i in range(48)],
             "series": [{"name": "Today", "data": now}, {"name": "Last week", "data": was, "print": "tone"}],
             "limit": {"name": "Limit", "value": 200}, "height": 220}
    columns = {"type": "columns", "title": "Threats refused", "unit": "k", "x": DAYS,
               "series": [{"name": "Inbound", "data": [18, 24, 21, 32, 27, 9, 7]}, {"name": "Outbound", "data": [11, 13, 16, 14, 19, 5, 4]}]}
    limit = {"type": "columns", "title": "Keys rotated", "unit": "per h", "x": [_hour(h) for h in range(8, 20)],
             "series": [{"name": "Keys", "data": [12, 14, 13, 17, 15, 19, 27, 24, 16, 14, 13, 12]}], "limit": {"name": "Limit", "value": 22}}
    stack = {"type": "columns", "title": "Load by protocol", "unit": "Mb/s", "x": DAYS, "stack": True,
             "series": [{"name": "Tunnel", "data": [42, 47, 44, 52, 49, 21, 18]}, {"name": "Sync", "data": [18, 21, 19, 24, 22, 14, 11]}, {"name": "Voice", "data": [9, 12, 10, 11, 14, 4, 3]}]}
    bars = {"type": "bars", "title": "Load by relay", "unit": "%", "max": 100,
            "rows": [{"name": "Lyon", "value": 91, "hot": True}, {"name": "Porto", "value": 74}, {"name": "Lisbon", "value": 68}, {"name": "Seoul", "value": 47}, {"name": "Osaka", "value": 22}]}
    halftone = {"type": "halftone", "title": "Traffic by hour", "unit": "k packets", "note": "one week, simulated", "rows": DAYS, "cols": [_hour(h) for h in range(0, 24, 2)], "data": _traffic(rng)}
    runs = [("Lisbon", ["ok"] * 28, "100%"), ("Porto", ["ok"] * 17 + ["warn"] * 3 + ["ok"] * 8, "98%"), ("Lyon", ["ok"] * 9 + ["warn"] * 2 + ["fault"] * 3 + ["busy"] * 2 + ["ok"] * 12, "87%"), ("Osaka", ["off"] * 11 + ["busy"] * 2 + ["ok"] * 15, "61%")]
    strip = {"type": "strip", "title": "Uptime", "note": "last 28 days, simulated", "rows": [{"name": n, "states": s, "note": p} for n, s, p in runs]}

    keys = "".join(f'<li><i class="ck ck--{k}"></i><b>{n}</b><span>{t}</span></li>' for k, n, t in [
        ("solid", "Solid", "The first series: what the chart is about."),
        ("screen", "Screen", "The second. The 45° hatch, never a grey."),
        ("keyline", "Keyline", "The third. The shape without its ink."),
        ("tone", "Tone", "What it is compared with: last week, a plan, the rest."),
        ("hot", "Coral", "What broke the limit. If nothing did, the latest reading.")])

    fleet = []
    for name, base, state, load in [("Lisbon", 23, "ok", 68), ("Porto", 31, "ok", 74), ("Lyon", 188, "warn", 91), ("Seoul", 142, "ok", 47)]:
        run = [round(base * (1 + rng.uniform(-.12, .12)) * (1.5 if name == "Lyon" and i > 12 else 1)) for i in range(20)]
        label = {"ok": "nominal", "warn": "caution"}[state]
        fleet.append(f'<tr><td>{name}</td><td><span class="state state--{state}">{label}</span></td><td><span data-spark="{",".join(map(str, run))}"></span></td><td class="n">{run[-1]} ms</td><td class="n">{load}%</td></tr>')
    table = ('<div class="stable-wrap"><table class="stable stable--tight"><thead><tr><th>Relay</th><th>State</th><th>Last hour</th><th class="n">Latency</th><th class="n">Load</th></tr></thead><tbody>'
             + "".join(fleet) + "</tbody></table></div>")

    cards = [
        _card("Stepped trace", "trace · SGChart(.trace)", "A sample holds until the next one, so the line is stepped and never smoothed. Whatever crosses the limit prints over it in coral; the latest reading is named in the margin.", _chart(trace), wide=True),
        _card("Four impressions", ".ck · SGImpressionSwatch", "One ink has no second hue to give, so a series is told apart by how it is printed. The order never changes, and it survives a photocopier.", f'<ul class="ckset">{keys}</ul>'),
        _card("Columns", "columns · SGChart(.columns)", "Side by side, solid and screen. Cuts sit top-left; the square corner on the right is the value.", _chart(columns)),
        _card("Columns with a limit", "limit", "A limit is a dashed rule with its name and number on it. Only the columns past it turn coral.", _chart(limit)),
        _card("Stacked columns", "stack: true · SGChart(.stacked)", "Three impressions in one column, two points of ground between them. Read the total at the top.", _chart(stack)),
        _card("Ranked bars", "bars · SGRankedBars", "Name, bar, number. The cut falls under the reading edge, so it never shortens the value.", _chart(bars)),
        _card("State strip", "strip · SGStateStrip", "One tick a day in the state's own mark: solid, hatched, coral, or gone.", _chart(strip)),
        _card("Halftone", "halftone · SGHalftone", "A matrix printed the way a newspaper prints grey: the bigger the dot, the more ink. Eight sizes, and one coral dot at the peak.", _chart(halftone), wide=True),
        _card("Sparks", "data-spark · SGSpark", "A stepped trace small enough for a table cell. The coral square is the last sample.", table, wide=True),
    ]
    return ('<section class="sec">\n  <div class="sec-h"><span class="sg-num">06</span><h2 class="sg-display">Data</h2><span class="sg-mono">charts in one ink · a series is an impression, never a hue · point at them, use the arrow keys, or turn them into a table</span></div>\n'
            '  <div class="insts">\n' + "\n".join(cards) + "\n  </div>\n</section>")


def overlays():
    dlg = ('<div class="ov-stage"><div class="ov-under" aria-hidden="true"><div class="hazard"></div><i></i><i></i><i></i><i></i></div>'
           '<div class="dlg"><header class="dlg-h"><span class="u-code">AX·12</span><h2>Drain relay Lyon?</h2></header><div class="hazard"></div>'
           '<div class="dlg-b"><p>Three routes move to Porto. Calls in progress stay up; new ones wait about 40 seconds.</p></div>'
           '<footer class="dlg-f"><button class="btn btn--ghost" type="button" data-ov="dialog">Keep it</button><button class="btn btn--print" type="button" data-ov="dialog">Drain Lyon</button></footer></div></div>')
    dlg_src = "shingo.dialog({ code: 'AX·12', title: 'Drain relay Lyon?', body: 'Three routes move to Porto.', actions: [{ label: 'Keep it', value: null }, { label: 'Drain Lyon', value: true }] }).then(function (yes) { … });"
    pal = ('<div class="ov-stage"><div class="dlg cmdk"><div class="cmdk-q"><svg aria-hidden="true"><use href="#g-i-scan"/></svg><span class="ov-typed">rel<i class="caret"></i></span><kbd>Esc</kbd></div>'
           '<div class="cmdk-l"><div class="arow" aria-current="true"><span class="arow__label">Relay fleet</span><span class="arow__val">Console</span><kbd>1</kbd></div><div class="arow"><span class="arow__label">Drain a relay</span><span class="arow__val">Command</span><kbd>D</kbd></div><div class="arow"><span class="arow__label">Export the relay log</span><span class="arow__val">Command</span></div></div>'
           '<div class="cmdk-f"><span>↑ ↓ move</span><span>↵ run</span><span>esc close</span></div></div></div>'
           '<button class="btn btn--print" type="button" data-ov="palette" style="margin-top:14px">Open this manual\'s index <kbd>⌘K</kbd></button>')
    pal_src = "shingo.palette([{ group: 'Views', label: 'Relay fleet', hint: 'Console', keys: '1', words: 'nodes network', run: function () { … } }]);"
    menu = ('<button class="btn btn--ghost" type="button" data-menu="ov-menu">Relay 03 · Lyon</button>'
            '<div class="menu arow-list" id="ov-menu"><div class="arow-head"><span>Relay 03</span></div><button class="arow" type="button" data-value="Traced">Trace route</button><button class="arow" type="button" data-value="Copied">Copy address</button><button class="arow" type="button" data-value="Muted">Mute alerts</button><button class="arow" type="button" data-value="Drained">Drain relay</button></div>'
            '<span class="sg-mono" role="status" id="ov-said">Nothing chosen yet</span>')
    hold = ('<button class="keycap" type="button" data-hold="1000" id="ov-hold"><span>Engage</span><small>HOLD 1 S</small><i class="led"></i></button>'
            '<span class="sg-mono" role="status" id="ov-held">Let go early and nothing happens</span>')
    off = ('<button class="btn btn--print" type="button" disabled>Send</button><button class="btn btn--ghost" type="button" disabled>Drain</button><button class="keycap" type="button" disabled style="flex:1 1 220px"><span>Engage</span><small>IN USE</small><i class="led"></i></button>')
    focus = ('<button class="btn btn--print is-focus" type="button">Confirm</button><button class="btn btn--ghost is-focus" type="button">Cancel</button><button class="btn is-focus" type="button">Arm</button>'
             '<label class="search is-focus" style="flex:1 1 200px"><svg aria-hidden="true"><use href="#g-i-scan"/></svg><input value="Lyon" aria-label="Focused search, shown for reference"></label>')
    cards = [
        _card("Dialog", "shingo.dialog() · .sgDialog", "A second sheet laid on the first. Nothing floats, so nothing casts a shadow or blurs: the page under it is screened back with the 45° hatch. The safe answer comes first and holds the focus. Esc keeps things as they are.", dlg, wide=True, src=dlg_src),
        _card("Command palette", "shingo.palette() · .sgCommandPalette", "Every place and every command under one key. It matches the start of a word first, then the middle, then loose letters.", pal, wide=True, src=pal_src),
        _card("Menu", ".menu · data-menu · SGMenu", "An action list that opens from a control and closes on the next click. Arrow keys, Home, End and the first letter all move.", menu, style="display:grid;gap:12px;justify-items:start"),
        _card("Hold to confirm", "data-hold · SGHoldKey", "A key that says HOLD 1 S means it. The plate fills at an even speed and fires at the end. For what can't be undone in a tap; Space and Enter hold it too.", hold, style="display:grid;gap:12px"),
        _card("Focus", ":focus-visible", "A ring drawn outside a cut plate is clipped with its corners, so the frame prints inside, in the plate's own text ink. Everything else takes a coral ring outside.", focus, style="display:flex;gap:10px;flex-wrap:wrap"),
        _card("Out of service", "[disabled]", "A plate that can't be pressed loses its ink, not its label: the text stays at full contrast so people can read what they are missing.", off, style="display:flex;gap:10px;flex-wrap:wrap"),
    ]
    return ('<section class="sec">\n  <div class="sec-h"><span class="sg-num">07</span><h2 class="sg-display">Overlays</h2><span class="sg-mono">a second sheet on the page · hatch behind it, no blur, no shadow · the keyboard reaches everything</span></div>\n'
            '  <div class="insts">\n' + "\n".join(cards) + "\n  </div>\n</section>")
