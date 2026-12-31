import SwiftUI
import Accessibility

// MARK: - Data
//
// Charts printed in one ink (README rule 21). A series is an impression, never a hue: solid,
// screen, keyline, tone, always in that order (`SGImpression`). Coral marks one thing: what
// breaks the limit or, when nothing does, the latest reading. Traces are stepped, because a
// sample holds until the next one. Drag across a chart to read it; VoiceOver gets the numbers
// as an audio graph. Mirrors web/shingo-chart.js.

/// One series. Its impression follows its place in the list unless you name one:
/// give a comparison (last week, a plan) `.tone`.
public struct SGSeries {
    public let name: String
    public let data: [Double?]
    public let print: SGImpression?
    public init(_ name: String, _ data: [Double?], print: SGImpression? = nil) { self.name = name; self.data = data; self.print = print }
}

/// The line a value should not cross. It prints as a dashed rule with its name and number.
public struct SGLimit {
    public let name: String
    public let value: Double
    public init(_ name: String = "Limit", _ value: Double) { self.name = name; self.value = value }
}

enum SGChartMath {
    static let order: [SGImpression] = [.solid, .screen, .keyline, .tone]
    static func impression(_ s: SGSeries, _ i: Int) -> SGImpression { s.print ?? order[min(i, 3)] }
    /// A clean top for the scale that divides into clean halves.
    static func top(_ big: Double) -> Double {
        guard big > 0 else { return 1 }
        let p = pow(10, floor(log10(big))), m = big / p
        for s in [1, 1.6, 2, 3, 4, 5, 6, 8, 10] where m <= s + 1e-9 { return s * p }
        return 10 * p
    }
    static func text(_ v: Double?) -> String {
        guard let v else { return "—" }
        let a = abs(v)
        if a >= 1e6 { return String(format: a >= 1e7 ? "%.0fM" : "%.1fM", v / 1e6) }
        if a >= 1e4 { return String(format: a >= 1e5 ? "%.0fK" : "%.1fK", v / 1e3) }
        return v.formatted(.number.precision(.fractionLength(0...(a < 100 ? 1 : 0))))
    }
    static func text(_ v: Double?, _ unit: String) -> String {
        guard v != nil, !unit.isEmpty else { return text(v) }
        return text(v) + (unit == "%" ? "" : " ") + unit
    }
}

/// The key to a chart: one swatch per series, in its own impression.
public struct SGImpressionSwatch: View {
    var kind: SGImpression
    @Environment(\.sgThemeMode) private var mode
    public init(_ kind: SGImpression) { self.kind = kind }
    public var body: some View {
        let p = SGPalette.resolved(for: mode)
        Group {
            switch kind {
            case .solid: Rectangle().fill(p.groundHi)
            case .screen: SGScreenFill(ink: p.groundHi, line: 1.2, period: 3).overlay(alignment: .top) { Rectangle().fill(p.groundHi).frame(height: SG.hair) }
            case .keyline: Rectangle().strokeBorder(p.groundHi, lineWidth: SG.hair)
            case .tone: Rectangle().fill(p.ground3).overlay(alignment: .top) { Rectangle().fill(p.groundDim).frame(height: SG.hair) }
            }
        }
        .frame(width: 18, height: 10)
        .accessibilityHidden(true)
    }
}

/// A stepped trace or a set of columns.
///
///     SGChart("Route latency", unit: "ms", x: times,
///             series: [SGSeries("Today", today), SGSeries("Last week", was, print: .tone)],
///             limit: SGLimit("Limit", 200))
///     SGChart("Threats refused", .columns, x: days, series: [inbound, outbound])
public struct SGChart: View {
    public enum Form { case trace, columns, stacked }
    let title: String, unit: String, note: String?, form: Form, x: [String], series: [SGSeries], limit: SGLimit?, height: CGFloat
    @State private var at: Int?
    @Environment(\.sgThemeMode) private var mode

    public init(_ title: String, _ form: Form = .trace, unit: String = "", note: String? = nil, x: [String] = [],
                series: [SGSeries], limit: SGLimit? = nil, height: CGFloat = 168) {
        self.title = title; self.form = form; self.unit = unit; self.note = note
        self.x = x; self.series = series; self.limit = limit; self.height = height
    }

    private var p: SGPalette { SGPalette.resolved(for: mode) }
    private var count: Int { max(1, series.map { $0.data.count }.max() ?? 1) }
    private var maxValue: Double {
        let big: Double
        if form == .stacked {
            big = (0..<count).map { i in series.reduce(0.0) { sum, s in sum + (value(s, i) ?? 0) } }.max() ?? 0
        } else {
            big = series.flatMap { $0.data.compactMap { $0 } }.max() ?? 0
        }
        return SGChartMath.top(max(big, (limit?.value ?? 0) * 1.08))
    }
    private func value(_ s: SGSeries, _ i: Int) -> Double? { i < s.data.count ? s.data[i] : nil }
    /// What prints coral: samples of the first series past the limit, else its latest reading.
    private var hot: Set<Int> {
        guard let lead = series.first, form == .trace || series.count == 1 else { return [] }
        if let limit {
            let over = lead.data.indices.filter { (lead.data[$0] ?? 0) > limit.value }
            if !over.isEmpty { return Set(over) }
        }
        guard let last = lead.data.lastIndex(where: { $0 != nil }) else { return [] }
        return Set([last])
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(title).sgCap(12).foregroundStyle(p.groundHi)
                Text([unit, note ?? ""].filter { !$0.isEmpty }.joined(separator: " · ")).sgMono(10.5).foregroundStyle(p.groundDim)
                Spacer(minLength: 0)
            }
            if series.count > 1 {
                HStack(spacing: 16) {
                    ForEach(series.indices, id: \.self) { i in
                        HStack(spacing: 7) {
                            SGImpressionSwatch(SGChartMath.impression(series[i], i))
                            Text(series[i].name).sgMono(10.5).foregroundStyle(p.onGround)
                        }
                    }
                }
            }
            GeometryReader { geo in
                let plot = Plot(size: geo.size, count: count, top: maxValue, right: form == .trace ? 62 : 4)
                ZStack(alignment: .topLeading) {
                    Canvas { ctx, _ in draw(ctx, plot) }
                    if let at { readout(at, plot) }
                }
                .contentShape(Rectangle())
                .gesture(DragGesture(minimumDistance: 6)
                    .onChanged { g in
                        let i = plot.index(at: g.location.x)
                        if i != at { at = i; SGHaptics.step(0) }
                    }
                    .onEnded { _ in at = nil })
            }
            .frame(height: height)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(summary))
        .accessibilityChartDescriptor(Descriptor(title: title, unit: unit, summary: summary, x: names, series: series, top: maxValue, continuous: form == .trace))
    }

    private var names: [String] { (0..<count).map { $0 < x.count ? x[$0] : String($0 + 1) } }
    private var summary: String {
        title + ". " + series.map { s in
            let d = s.data.compactMap { $0 }
            guard let last = d.last, let lo = d.min(), let hi = d.max() else { return "\(s.name): no data" }
            return "\(s.name): latest \(SGChartMath.text(last, unit)), low \(SGChartMath.text(lo)), high \(SGChartMath.text(hi))"
        }.joined(separator: ". ")
    }

    // MARK: geometry

    struct Plot {
        let box: CGRect, step: CGFloat, count: Int, top: Double
        init(size: CGSize, count: Int, top: Double, right: CGFloat) {
            box = CGRect(x: 38, y: 8, width: max(1, size.width - 38 - right), height: max(1, size.height - 28))
            self.count = count; self.top = top; step = box.width / CGFloat(count)
        }
        func y(_ v: Double) -> CGFloat { box.maxY - CGFloat(min(1, max(0, v / top))) * box.height }
        func x(_ i: Int) -> CGFloat { box.minX + CGFloat(i) * step }
        func index(at px: CGFloat) -> Int { min(count - 1, max(0, Int((px - box.minX) / step))) }
    }

    // MARK: drawing

    private func draw(_ ctx: GraphicsContext, _ k: Plot) {
        for f in [0, 0.5, 1.0] {
            let y = k.y(k.top * f)
            ctx.fill(Path(CGRect(x: k.box.minX, y: y - 0.5, width: k.box.width, height: f == 0 ? SG.hair : 1)), with: .color(f == 0 ? p.groundHi : p.ground3))
            ctx.draw(small(SGChartMath.text(k.top * f)), at: CGPoint(x: k.box.minX - 8, y: y), anchor: .trailing)
        }
        if let first = x.first, let last = x.last, x.count > 1 {
            let y = k.box.maxY + 11
            if form != .trace, k.step > 30 {
                for i in x.indices { ctx.draw(small(x[i]), at: CGPoint(x: k.x(i) + k.step / 2, y: y)) }
            } else {
                ctx.draw(small(first), at: CGPoint(x: k.box.minX, y: y), anchor: .leading)
                ctx.draw(small(last), at: CGPoint(x: k.box.maxX, y: y), anchor: .trailing)
            }
        }
        if form == .trace { rule(ctx, k); traces(ctx, k); name(ctx, k) } else { columns(ctx, k); rule(ctx, k); name(ctx, k) }
        if let at {
            let mid = k.x(at) + k.step / 2
            ctx.fill(Path(CGRect(x: mid - SG.hair / 2, y: k.box.minY, width: SG.hair, height: k.box.height)), with: .color(p.groundHi))
        }
    }
    private func small(_ s: String, ink: Color? = nil) -> Text {
        Text(s.uppercased()).font(SGFont.mono(10)).foregroundStyle(ink ?? p.groundDim)
    }
    private func rule(_ ctx: GraphicsContext, _ k: Plot) {
        guard let limit else { return }
        var line = Path(); let y = k.y(limit.value)
        line.move(to: CGPoint(x: k.box.minX, y: y)); line.addLine(to: CGPoint(x: k.box.maxX, y: y))
        ctx.stroke(line, with: .color(p.groundDim), style: StrokeStyle(lineWidth: SG.hair, dash: [6, 4]))
    }
    private func name(_ ctx: GraphicsContext, _ k: Plot) {
        guard let limit, let lead = series.first else { return }
        let text = ctx.resolve(small("\(limit.name) \(SGChartMath.text(limit.value, unit))")), size = text.measure(in: k.box.size), y = k.y(limit.value) - size.height - 3
        // the name goes to the end of the rule where the line is not
        func busy(_ x0: CGFloat) -> Int {
            (k.index(at: x0)...k.index(at: x0 + size.width)).filter { i in
                guard let v = value(lead, i) else { return false }
                return form == .trace ? abs(k.y(v) - (y + size.height / 2)) < size.height : k.y(v) < y + size.height
            }.count
        }
        let left = k.box.minX + 4, right = k.box.maxX - size.width - 4, x0 = busy(left) <= busy(right) ? left : right
        ctx.fill(Path(CGRect(x: x0 - 3, y: y - 1, width: size.width + 6, height: size.height + 2)), with: .color(p.ground))
        ctx.draw(text, at: CGPoint(x: x0, y: y), anchor: .topLeading)
    }

    private func traces(_ ctx: GraphicsContext, _ k: Plot) {
        // the lead prints last, over everything it is compared with
        let depth: [SGImpression] = [.tone, .screen, .keyline, .solid]
        for kind in depth {
            for (i, s) in series.enumerated() where SGChartMath.impression(s, i) == kind {
                let (line, area) = stepped(s, k)
                switch kind {
                case .tone: ctx.fill(area, with: .color(p.ground3)); ctx.stroke(line, with: .color(p.groundDim), lineWidth: SG.hair)
                case .screen: hatch(ctx, area, k.box); ctx.stroke(line, with: .color(p.groundHi), lineWidth: SG.hair)
                case .keyline: ctx.stroke(line, with: .color(p.groundHi), lineWidth: 1)
                case .solid: ctx.stroke(line, with: .color(p.groundHi), lineWidth: 2.5)
                }
            }
        }
        guard let lead = series.first, let last = lead.data.lastIndex(where: { $0 != nil }), let now = lead.data[last] else { return }
        let marks = hot
        if let limit {
            var over = Path(), open = false
            for i in lead.data.indices {
                guard let v = lead.data[i], v > limit.value else { open = false; continue }
                let a = CGPoint(x: k.x(i), y: k.y(v))
                if open { over.addLine(to: a) } else { over.move(to: a) }
                over.addLine(to: CGPoint(x: k.x(i + 1), y: a.y)); open = true
            }
            ctx.stroke(over, with: .color(p.coral), lineWidth: 4)
        }
        let c = CGPoint(x: k.x(last + 1) + 1.5, y: k.y(now))
        ctx.fill(Path(CGRect(x: c.x - 6.5, y: c.y - 6.5, width: 13, height: 13)), with: .color(p.ground))
        ctx.fill(Path(CGRect(x: c.x - 4.5, y: c.y - 4.5, width: 9, height: 9)), with: .color(marks.contains(last) ? p.coral : p.groundHi))
        ctx.draw(Text(SGChartMath.text(now)).font(SGFont.number(15)).foregroundStyle(p.groundHi), at: CGPoint(x: c.x + 11, y: max(k.box.minY + 6, c.y)), anchor: .leading)
    }
    private func stepped(_ s: SGSeries, _ k: Plot) -> (Path, Path) {
        var line = Path(), area = Path(), start: CGFloat?
        for i in s.data.indices {
            guard let v = s.data[i] else {
                if let x0 = start { area.addLine(to: CGPoint(x: k.x(i), y: k.box.maxY)); area.addLine(to: CGPoint(x: x0, y: k.box.maxY)); area.closeSubpath() }
                start = nil; continue
            }
            let a = CGPoint(x: k.x(i), y: k.y(v)), b = CGPoint(x: k.x(i + 1), y: a.y)
            if start == nil { start = a.x; line.move(to: a); area.move(to: CGPoint(x: a.x, y: k.box.maxY)); area.addLine(to: a) } else { line.addLine(to: a); area.addLine(to: a) }
            line.addLine(to: b); area.addLine(to: b)
        }
        if let x0 = start { area.addLine(to: CGPoint(x: k.x(s.data.count), y: k.box.maxY)); area.addLine(to: CGPoint(x: x0, y: k.box.maxY)); area.closeSubpath() }
        return (line, area)
    }
    /// The 45° screen, clipped to a shape.
    private func hatch(_ ctx: GraphicsContext, _ shape: Path, _ box: CGRect) {
        var c = ctx; c.clip(to: shape)
        var lines = Path(), x = box.minX - box.height
        while x < box.maxX { lines.move(to: CGPoint(x: x, y: box.maxY)); lines.addLine(to: CGPoint(x: x + box.height, y: box.minY)); x += 4.5 * CGFloat(2).squareRoot() }
        c.stroke(lines, with: .color(p.groundHi), lineWidth: SG.hair)
    }

    private func columns(_ ctx: GraphicsContext, _ k: Plot) {
        let side = form == .columns ? CGFloat(series.count) : 1, w = max(2, min(24, (k.step - 4 - 2 * (side - 1)) / side)), marks = hot
        for i in 0..<count {
            var x = k.x(i) + (k.step - w * side - 2 * (side - 1)) / 2, base = 0.0
            for (j, s) in series.enumerated() {
                guard let v = value(s, i) else { continue }
                let foot = form == .stacked && base > 0 ? k.y(base) - 2 : k.box.maxY, head = min(foot - 1, k.y(base + v))
                let cut = form == .stacked && j < series.count - 1 ? 0 : max(0, min(5, min(w / 3, foot - head)))
                let rect = CGRect(x: x, y: head, width: w, height: foot - head)
                switch SGChartMath.impression(s, j) {
                case _ where marks.contains(i): ctx.fill(column(rect, cut), with: .color(p.coral))
                case .solid: ctx.fill(column(rect, cut), with: .color(p.groundHi))
                case .tone: ctx.fill(column(rect, cut), with: .color(p.ground3))
                case .screen:
                    hatch(ctx, column(rect, cut), k.box)
                    ctx.fill(Path(CGRect(x: rect.minX + cut, y: rect.minY, width: w - cut, height: SG.hair)), with: .color(p.groundHi))
                case .keyline: ctx.stroke(column(rect.insetBy(dx: 0.75, dy: 0.75), cut), with: .color(p.groundHi), lineWidth: SG.hair)
                }
                if form == .stacked { base += v } else { x += w + 2 }
            }
        }
    }
    /// The cut sits top-left; the top edge, read from the right corner, is the value.
    private func column(_ r: CGRect, _ c: CGFloat) -> Path {
        var q = Path()
        q.move(to: CGPoint(x: r.minX, y: r.maxY)); q.addLine(to: CGPoint(x: r.minX, y: r.minY + c)); q.addLine(to: CGPoint(x: r.minX + c, y: r.minY))
        q.addLine(to: CGPoint(x: r.maxX, y: r.minY)); q.addLine(to: CGPoint(x: r.maxX, y: r.maxY)); q.closeSubpath()
        return q
    }

    // MARK: the readout

    private func readout(_ i: Int, _ k: Plot) -> some View {
        let mid = k.x(i) + k.step / 2, right = mid > k.box.midX
        return VStack(alignment: .leading, spacing: 4) {
            Text(names[i]).sgMono(10).foregroundStyle(p.inkDim)
            ForEach(series.indices, id: \.self) { j in
                HStack(spacing: 7) {
                    Text(SGChartMath.text(value(series[j], i), unit)).font(SGFont.number(13)).foregroundStyle(p.ink)
                    if series.count > 1 { Text(series[j].name).sgMono(10.5).foregroundStyle(p.inkDim) }
                }
            }
        }
        .padding(.horizontal, 12).padding(.vertical, 9)
        .background(ChamferRect(cut: 8).fill(p.groundHi))
        .fixedSize()
        .frame(width: k.box.width, alignment: right ? .trailing : .leading)
        .offset(x: right ? mid - 14 - k.box.width : mid + 14, y: k.box.minY)
        .allowsHitTesting(false)
    }

    // MARK: audio graph

    struct Descriptor: AXChartDescriptorRepresentable {
        let title: String, unit: String, summary: String, x: [String], series: [SGSeries], top: Double, continuous: Bool
        func makeChartDescriptor() -> AXChartDescriptor {
            let u = unit
            return AXChartDescriptor(
                title: title, summary: summary,
                xAxis: AXCategoricalDataAxisDescriptor(title: "Sample", categoryOrder: x),
                yAxis: AXNumericDataAxisDescriptor(title: u.isEmpty ? "Value" : u, range: 0...top, gridlinePositions: []) { SGChartMath.text($0, u) },
                additionalAxes: [],
                series: series.map { s in
                    AXDataSeriesDescriptor(name: s.name, isContinuous: continuous, dataPoints: s.data.enumerated().compactMap { i, v in
                        guard let v, i < x.count else { return nil }
                        return AXDataPoint(x: x[i], y: v)
                    })
                })
        }
    }
}

// MARK: - Ranked bars

/// Name, bar, number. The cut falls under the reading edge, so it never shortens the value.
public struct SGRankedBars: View {
    public struct Row { public let name: String; public let value: Double; public let hot: Bool
        public init(_ name: String, _ value: Double, hot: Bool = false) { self.name = name; self.value = value; self.hot = hot } }
    var rows: [Row]; var unit: String; var top: Double?
    @Environment(\.sgThemeMode) private var mode
    public init(_ rows: [Row], unit: String = "", max top: Double? = nil) { self.rows = rows; self.unit = unit; self.top = top }
    public var body: some View {
        let p = SGPalette.resolved(for: mode), full = Swift.max(top ?? rows.map(\.value).max() ?? 1, 1e-9)
        Grid(alignment: .leading, horizontalSpacing: 12, verticalSpacing: 9) {
            ForEach(rows.indices, id: \.self) { i in
                let r = rows[i]
                GridRow {
                    Text(r.name).sgCap(11).foregroundStyle(p.groundHi)
                    GeometryReader { geo in
                        ZStack(alignment: .bottomLeading) {
                            Rectangle().fill(p.ground3).frame(height: 1)
                            TagCut(cut: 6).fill(r.hot ? p.coral : p.groundHi).frame(width: Swift.max(2, geo.size.width * r.value / full))
                        }
                    }
                    .frame(height: 12)
                    Text(SGChartMath.text(r.value, unit)).sgMono(11).monospacedDigit().foregroundStyle(p.groundHi).gridColumnAlignment(.trailing)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}

// MARK: - Halftone

/// A matrix printed the way a newspaper prints grey: the dot's area is the value, in eight sizes,
/// with one coral dot at the peak.
public struct SGHalftone: View {
    var rows: [String]; var columns: [String]; var data: [[Double]]; var unit: String
    @Environment(\.sgThemeMode) private var mode
    public init(rows: [String], columns: [String], data: [[Double]], unit: String = "") { self.rows = rows; self.columns = columns; self.data = data; self.unit = unit }
    public var body: some View {
        let p = SGPalette.resolved(for: mode), flat = data.flatMap { $0 }, peak = Swift.max(flat.max() ?? 1, 1e-9), first = flat.firstIndex(of: peak)
        let every = columns.count > 12 ? 4 : (columns.count > 8 ? 2 : 1)
        Grid(alignment: .leading, horizontalSpacing: 2, verticalSpacing: 2) {
            ForEach(rows.indices, id: \.self) { i in
                GridRow {
                    Text(rows[i]).sgMono(10).foregroundStyle(p.groundDim).padding(.trailing, 6)
                    ForEach(columns.indices, id: \.self) { j in
                        let v = i < data.count && j < data[i].count ? data[i][j] : 0
                        let d = (ceil(8 * v / peak) / 8).squareRoot() * 0.92
                        GeometryReader { geo in
                            let s = min(geo.size.width, geo.size.height) * d
                            Rectangle().fill(p.ground2)
                            Rectangle().fill(i * columns.count + j == first ? p.coral : p.groundHi).frame(width: s, height: s).position(x: geo.size.width / 2, y: geo.size.height / 2)
                        }
                        .frame(maxWidth: .infinity).frame(height: 24)
                        .accessibilityElement()
                        .accessibilityLabel(Text("\(rows[i]), \(columns[j]), \(SGChartMath.text(v, unit))"))
                    }
                }
            }
            GridRow {
                Color.clear.gridCellUnsizedAxes([.horizontal, .vertical])
                ForEach(columns.indices, id: \.self) { j in
                    Text(j % every == 0 ? columns[j] : "").sgMono(10).foregroundStyle(p.groundDim).fixedSize().frame(width: 0, alignment: .leading)
                }
            }
            .accessibilityHidden(true)
        }
    }
}

// MARK: - State strip

/// One unit's history: a tick per sample, in the state's own mark (rule 15).
public struct SGStateStrip: View {
    var states: [SGStateKind]
    @Environment(\.sgThemeMode) private var mode
    public init(_ states: [SGStateKind]) { self.states = states }
    public var body: some View {
        let p = SGPalette.resolved(for: mode)
        HStack(spacing: 2) {
            ForEach(states.indices, id: \.self) { i in
                switch states[i] {
                case .nominal: Rectangle().fill(p.groundHi)
                case .caution: SGScreenFill(ink: p.groundHi, line: 1.5, period: 4).overlay(Rectangle().strokeBorder(p.groundHi, lineWidth: 1))
                case .fault: Rectangle().fill(p.coral)
                case .offline: Rectangle().fill(p.groundDim).frame(height: 2).frame(maxHeight: .infinity, alignment: .bottom)
                case .syncing: SGScreenFill(ink: p.groundDim, line: 1.5, period: 4)
                }
            }
        }
        .frame(height: 20)
        .accessibilityElement()
        .accessibilityLabel(Text(SGStateKind.allCases.compactMap { k in
            let n = states.filter { $0 == k }.count
            return n > 0 ? "\(k.rawValue) \(n) of \(states.count)" : nil
        }.joined(separator: ", ")))
    }
}

// MARK: - Spark

/// A stepped trace small enough for a table cell. The coral square is the last sample.
/// `span` is the least range the height may stand for, so a quiet line prints quiet.
public struct SGSpark: View {
    var data: [Double?]; var span: Double
    @Environment(\.sgThemeMode) private var mode
    public init(_ data: [Double?], span: Double = 0) { self.data = data; self.span = span }
    public var body: some View {
        let p = SGPalette.resolved(for: mode)
        Canvas { ctx, size in
            let known = data.compactMap { $0 }
            guard var lo = known.min(), var hi = known.max() else { return }
            let least = max(span, hi * 0.15, 1e-9)
            if hi - lo < least { lo = max(0, (hi + lo - least) / 2); hi = lo + least }
            let step = (size.width - 5) / CGFloat(data.count)
            var line = Path(), open = false, end: CGPoint?
            for (i, v) in data.enumerated() {
                guard let v else { open = false; end = nil; continue }
                let y = size.height - 2 - CGFloat((v - lo) / (hi - lo)) * (size.height - 4), a = CGPoint(x: CGFloat(i) * step, y: y)
                if open { line.addLine(to: a) } else { line.move(to: a) }
                line.addLine(to: CGPoint(x: a.x + step, y: y)); open = true; end = CGPoint(x: size.width - 5, y: y - 2.5)
            }
            ctx.stroke(line, with: .color(p.groundHi), lineWidth: SG.hair)
            if let end { ctx.fill(Path(CGRect(origin: end, size: CGSize(width: 5, height: 5))), with: .color(p.coral)) }
        }
        .frame(width: 76, height: 18)
        .accessibilityHidden(true)
    }
}

private struct SGChartPreview: View {
    private let days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                SGChart("Latency", unit: "ms", x: (0..<12).map { "9:\(30 + $0) AM" },
                        series: [SGSeries("Now", [96, 101, 98, 112, 124, 118, 143, 168, 187, 204, 219, 212]), SGSeries("Yesterday", [104, 99, 108, 110, 104, 112, 109, 114, 118, 112, 108, 110], print: .tone)],
                        limit: SGLimit("Limit", 200))
                SGChart("Load by protocol", .stacked, unit: "Mb/s", x: days, series: [SGSeries("Tunnel", [42, 47, 44, 52, 49, 21, 18]), SGSeries("Sync", [18, 21, 19, 24, 22, 14, 11]), SGSeries("Voice", [9, 12, 10, 11, 14, 4, 3])])
                SGRankedBars([.init("Lyon", 91, hot: true), .init("Porto", 74), .init("Lisbon", 68), .init("Osaka", 22)], unit: "%", max: 100)
                SGHalftone(rows: days, columns: ["12 AM", "4 AM", "8 AM", "12 PM", "4 PM", "8 PM"], data: days.indices.map { d in (0..<6).map { h in Double((h * 3 + d * 2) % 11 + 1) } })
                SGStateStrip(Array(repeating: .nominal, count: 14) + [.caution, .caution, .fault, .syncing] + Array(repeating: .nominal, count: 8))
                SGSpark([23, 24, 22, 25, 31, 28, 26, 27])
            }
            .padding(SG.gutter)
        }
        .background(StripeField())
    }
}

#Preview("Data · dark") { SGChartPreview().preferredColorScheme(.dark).onAppear { SGFont.register() } }
#Preview("Data · light") { SGChartPreview().preferredColorScheme(.light).onAppear { SGFont.register() } }
