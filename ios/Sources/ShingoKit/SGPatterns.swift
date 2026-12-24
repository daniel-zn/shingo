import SwiftUI

// MARK: - Patterns for any app
//
// State language, spec table, the form set, telex, skeletons, toast,
// disclosure plate, code callout and action list.
// Mirrors the "patterns" block of web/shingo.css.

// MARK: State language

/// Every system state has one fixed shape.
public enum SGStateKind: String, CaseIterable {
    case nominal, caution, fault, offline, syncing
}

public struct SGState: View {
    var kind: SGStateKind; var label: String?
    public init(_ kind: SGStateKind, label: String? = nil) { self.kind = kind; self.label = label }
    public var body: some View {
        HStack(spacing: 8) {
            SGStateMark(kind).frame(width: kind == .syncing ? 22 : 11, height: 11)
            SGScrambleText(label ?? kind.rawValue, weight: .touch).sgMono(10.5).lineLimit(1).fixedSize(horizontal: true, vertical: false)
        }
        .foregroundStyle(kind == .fault ? SG.signalText : (kind == .offline ? SG.groundDim : SG.groundHi))
        .accessibilityElement(children: .combine)
    }
}

/// The shape on its own, for a legend, a map pin or a status matrix.
public struct SGStateMark: View {
    var kind: SGStateKind
    public init(_ kind: SGStateKind) { self.kind = kind }
    @ViewBuilder public var body: some View {
        switch kind {
        case .nominal: Rectangle().fill(SG.groundHi)
        case .caution: HazardFill(a: SG.groundHi, b: .clear, period: 4).overlay(Rectangle().strokeBorder(SG.groundHi, lineWidth: SG.hair))
        case .fault: SGHardX().fill(SG.coral)
        case .offline: SGHardX().fill(SG.groundDim)
        case .syncing: HazardFill(a: SG.groundHi, b: .clear, period: 5)
        }
    }
}

/// A two-column matrix of system states: a wide-caps line over a mono status, with the state's own shape.
public struct SGStatusMatrix: View {
    public struct Item { public let title: String; public let status: String; public let kind: SGStateKind
        public init(_ title: String, status: String, kind: SGStateKind = .nominal) { self.title = title; self.status = status; self.kind = kind } }
    var items: [Item]; var columns: Int
    public init(_ items: [Item], columns: Int = 2) { self.items = items; self.columns = columns }
    public var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 18, alignment: .topLeading), count: columns), alignment: .leading, spacing: 12) {
            ForEach(items.indices, id: \.self) { i in
                let it = items[i]
                VStack(alignment: .leading, spacing: 3) {
                    Text(it.title).sgWordmark(11.5).foregroundStyle(SG.groundHi)
                    HStack(spacing: 6) {
                        SGStateMark(it.kind).frame(width: it.kind == .syncing ? 14 : 8, height: 8)
                        Text(it.status).sgMono(10).foregroundStyle(it.kind == .fault ? SG.signalText : SG.groundDim)
                    }
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}

// MARK: Spec table

/// A list as an engineering spec sheet: coded columns, row index, tabular figures,
/// and the coral bar on the selected row. `tight` drops the index and the codes and closes the rows up,
/// for a short read-only table on a phone: its rows do not select.
public struct SGSpecTable<Row: Identifiable, Cells: View>: View {
    public struct Column { public let code: String; public let title: String; public let trailing: Bool
        public init(_ code: String, _ title: String, trailing: Bool = false) { self.code = code; self.title = title; self.trailing = trailing } }
    let columns: [Column]; let rows: [Row]
    @Binding var selection: Row.ID?
    let tight: Bool
    let cells: (Row) -> Cells

    public init(columns: [Column], rows: [Row], selection: Binding<Row.ID?>, tight: Bool = false, @ViewBuilder cells: @escaping (Row) -> Cells) {
        self.columns = columns; self.rows = rows; _selection = selection; self.tight = tight; self.cells = cells
    }

    /// Read-only compact table without row selection, row index, or column codes.
    public init(columns: [Column], rows: [Row], @ViewBuilder cells: @escaping (Row) -> Cells) {
        self.columns = columns; self.rows = rows; _selection = .constant(nil); self.tight = true; self.cells = cells
    }

    public var body: some View {
        VStack(spacing: 0) {
            HStack(alignment: .bottom) {
                if !tight { Text("Nº").frame(width: 28, alignment: .leading) }
                ForEach(columns.indices, id: \.self) { i in
                    VStack(alignment: columns[i].trailing ? .trailing : .leading, spacing: 2) {
                        if !tight { Text(columns[i].code).sgMono(10).foregroundStyle(SG.groundDim) }
                        SGScrambleText(columns[i].title, weight: .label, delay: 0.09 + Double(i) * 0.018)
                    }
                    .frame(maxWidth: .infinity, alignment: columns[i].trailing ? .trailing : .leading)
                }
            }
            .sgCap(10).foregroundStyle(SG.groundHi)
            .padding(.horizontal, tight ? 0 : 14).padding(.bottom, tight ? 6 : 7)
            .overlay(alignment: .bottom) { Rectangle().fill(SG.groundHi).frame(height: SG.hair) }
            ForEach(Array(rows.enumerated()), id: \.element.id) { i, row in
                let on = !tight && row.id == selection
                let rowView = HStack {
                    if !tight { Text(String(format: "%02d", i + 1)).sgMono(10).foregroundStyle(SG.groundDim).frame(width: 28, alignment: .leading) }
                    cells(row)
                }
                .padding(.horizontal, tight ? 0 : 14).padding(.vertical, tight ? 6.5 : 9)
                .background(on ? SG.ground2 : .clear)
                .overlay(alignment: .leading) { if on { Rectangle().fill(SG.coral).frame(width: 4) } }
                .overlay(alignment: .bottom) { Rectangle().fill(SG.ground3).frame(height: 1) }
                if tight {
                    rowView
                } else {
                    rowView
                        .contentShape(Rectangle())
                        .onTapGesture { selection = row.id; SGHaptics.tick() }
                        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
                }
            }
        }
    }
}

// MARK: Form set

/// Checkbox as a hard X in a square.
public struct SGXCheckboxStyle: ToggleStyle {
    public init() {}
    public func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 10) {
            ZStack {
                Rectangle().strokeBorder(SG.groundHi, lineWidth: SG.hair)
                if configuration.isOn { SGHardX().fill(SG.groundHi).padding(4) }
            }
            .frame(width: 20, height: 20)
            configuration.label.sgCap(11.5).foregroundStyle(SG.groundHi)
        }
        .contentShape(Rectangle())
        .onTapGesture { configuration.isOn.toggle(); SGHaptics.tick() }
        .accessibilityAddTraits(.isButton)
    }
}

/// Radio as a diamond. Use one per option, bound to a shared selection.
public struct SGDiamondRadio<Value: Hashable>: View {
    var title: String; var value: Value; @Binding var selection: Value
    public init(_ title: String, value: Value, selection: Binding<Value>) { self.title = title; self.value = value; _selection = selection }
    public var body: some View {
        let on = value == selection
        HStack(spacing: 10) {
            ZStack {
                Diamond().stroke(SG.groundHi, lineWidth: 2.2)
                if on { Diamond().fill(SG.groundHi).padding(6) }
            }
            .frame(width: 20, height: 20)
            Text(title).sgCap(11.5).foregroundStyle(SG.groundHi)
        }
        .contentShape(Rectangle())
        .onTapGesture { selection = value; SGHaptics.tick() }
        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
    }
    struct Diamond: Shape {
        func path(in r: CGRect) -> Path { Path { p in p.addLines([CGPoint(x: r.midX, y: r.minY), CGPoint(x: r.maxX, y: r.midY), CGPoint(x: r.midX, y: r.maxY), CGPoint(x: r.minX, y: r.midY)]); p.closeSubpath() } }
    }
}

/// Stepper as two cut keys around a wide numeral.
public struct SGStepper: View {
    @Binding var value: Int; var range: ClosedRange<Int>
    public init(value: Binding<Int>, in range: ClosedRange<Int>) { _value = value; self.range = range }
    public var body: some View {
        HStack(spacing: 4) {
            key("−") { value = max(range.lowerBound, value - 1) }
            SGScrambleText("\(value)", weight: .touch).font(SGFont.number(22)).monospacedDigit().foregroundStyle(SG.groundHi).frame(minWidth: 64)
            key("+") { value = min(range.upperBound, value + 1) }
        }
        .accessibilityElement()
        .accessibilityValue(Text("\(value)"))
        .accessibilityAdjustableAction { d in value = d == .increment ? min(range.upperBound, value + 1) : max(range.lowerBound, value - 1) }
    }
    private func key(_ s: String, _ action: @escaping () -> Void) -> some View {
        Button { action(); SGHaptics.tick() } label: {
            Text(s).font(SGFont.mono(18)).foregroundStyle(SG.ground).frame(width: 40, height: 40).background(ChamferRect(cut: 7).fill(SG.groundHi))
        }.buttonStyle(.plain)
    }
}

/// Search field with the scan reticle and a key hint.
public struct SGSearchField: View {
    @Binding var text: String; var prompt: String
    @FocusState private var focused: Bool
    public init(text: Binding<String>, prompt: String = "Search") { _text = text; self.prompt = prompt }
    public var body: some View {
        HStack(spacing: 10) {
            SGIcon(.scan).frame(width: 18, height: 18).foregroundStyle(SG.groundHi)
            TextField("", text: $text, prompt: Text(prompt.uppercased()).font(SGFont.mono(11)).foregroundStyle(SG.groundDim))
                .font(SGFont.body(14)).foregroundStyle(SG.groundHi).focused($focused)
        }
        .padding(.horizontal, 12).frame(height: 44)
        .background(ChamferRect(cut: 10).strokeBorder(focused ? SG.coral : SG.groundDim, lineWidth: SG.hair))
    }
}

// MARK: Clock

/// Times of day are 12-hour: "9:41 AM", never 24-hour (README rule 16). Use it for telex
/// timestamps and anywhere a clock time prints; mirrors `window.shingo.clock(date)`.
public enum SGClock {
    private static let formatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "h:mm a"
        return f
    }()
    public static func string(_ date: Date = Date()) -> String { formatter.string(from: date) }
}

// MARK: Telex

/// A notification that types itself in like a teleprinter.
public struct SGTelex: View {
    var state: SGStateKind; var message: String; var time: String
    @State private var typed = ""
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    public init(_ state: SGStateKind, _ message: String, time: String) { self.state = state; self.message = message; self.time = time }
    public var body: some View {
        HStack(spacing: 12) {
            SGState(state)
            Text(typed.isEmpty && reduceMotion ? message : typed).lineLimit(1).frame(maxWidth: .infinity, alignment: .leading)
            SGScrambleText(time, weight: .data, delay: 0.3).foregroundStyle(SG.groundDim)
        }
        .sgMono(11).foregroundStyle(SG.groundHi)
        .padding(.horizontal, 14).padding(.vertical, 11)
        .overlay(Rectangle().strokeBorder(SG.groundHi, lineWidth: SG.hair))
        .overlay(alignment: .leading) { if state == .fault { Rectangle().fill(SG.coral).frame(width: 5) } }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("\(state.rawValue), \(message), \(time)"))
        .task(id: message) {
            if state == .fault { SGHaptics.alarm() }
            guard !reduceMotion else { typed = message; return }
            for i in 1...max(1, message.count) {
                typed = String(message.prefix(i)) + (i < message.count ? "▮" : "")
                try? await Task.sleep(nanoseconds: UInt64.random(in: 14_000_000...44_000_000))
            }
        }
    }
}

// MARK: Skeleton

/// Drafting hatch while data loads.
public struct SGSkeleton: View {
    public init() {}
    public var body: some View {
        HazardFill(a: SG.ground3, b: .clear, period: 6)
            .overlay(Rectangle().strokeBorder(SG.ground3, lineWidth: 1))
            .accessibilityLabel(Text("Loading"))
    }
}

// MARK: Toast

/// Compact cut-plate transient notice banner with a coral left accent bar.
public struct SGToast: View {
    var message: String
    var tag: String?

    public init(_ message: String, tag: String? = nil) {
        self.message = message; self.tag = tag
    }

    public var body: some View {
        let shape = ChamferRect(cut: SG.cutS)
        HStack(spacing: 10) {
            if let tag {
                Text(tag).sgMono(10).foregroundStyle(SG.groundDim)
            }
            Text(message)
                .font(SGFont.body(13))
                .foregroundStyle(SG.groundHi)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.leading, 18)
        .padding(.trailing, 14)
        .padding(.vertical, 10)
        .background {
            shape.fill(SG.ground2)
                .overlay(alignment: .leading) {
                    Rectangle().fill(SG.coral).frame(width: 4).padding(.leading, SG.hair)
                }
                .clipShape(shape)
                .overlay(shape.strokeBorder(SG.groundHi, lineWidth: SG.hair))
        }
        .accessibilityElement(children: .combine)
    }
}

// MARK: Disclosure plate

/// Collapsible cut-plate card with a mechanical marker, uppercase title and optional status tag.
public struct SGDisclosure<Content: View>: View {
    var title: String
    var tag: String?
    @Binding var isExpanded: Bool
    let content: () -> Content

    public init(_ title: String, tag: String? = nil, isExpanded: Binding<Bool>,
                @ViewBuilder content: @escaping () -> Content) {
        self.title = title; self.tag = tag; _isExpanded = isExpanded; self.content = content
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Button {
                isExpanded.toggle()
                SGHaptics.tick()
            } label: {
                HStack(spacing: 10) {
                    Text(isExpanded ? "▾" : "▸")
                        .sgMono(12, upper: false)
                        .foregroundStyle(SG.groundHi)
                        .frame(width: 11)
                    SGScrambleText(title, weight: .label)
                        .sgCap(11.5)
                        .foregroundStyle(SG.groundHi)
                    Spacer(minLength: 8)
                    if let tag {
                        Text(tag).sgMono(10).foregroundStyle(SG.groundDim)
                    }
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 11)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityValue(Text(isExpanded ? "Expanded" : "Collapsed"))

            if isExpanded {
                Rectangle().fill(SG.ground3).frame(height: 1).padding(.horizontal, 14)
                content()
                    .font(SGFont.body(13))
                    .foregroundStyle(SG.onGround)
                    .padding(.horizontal, 14)
                    .padding(.top, 11)
                    .padding(.bottom, 13)
            }
        }
        .chamferFrame(cut: SG.cutM, fill: SG.ground, line: isExpanded ? SG.groundDim : SG.ground3)
    }
}

// MARK: Code callout

/// Framed cut-plate verification or pairing code display with micro-label and wide-tracked tabular figures.
public struct SGCodeCallout: View {
    var code: String
    var label: String
    var tag: String?
    var note: String?
    var signal: Bool

    public init(_ code: String, label: String = "Verification code", tag: String? = nil,
                note: String? = nil, signal: Bool = false) {
        self.code = code; self.label = label; self.tag = tag; self.note = note; self.signal = signal
    }

    public var body: some View {
        let shape = ChamferRect(cut: SG.cutM)
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text(label).sgMono(10).foregroundStyle(SG.groundDim)
                Spacer(minLength: 8)
                if let tag {
                    Text(tag).sgMono(10).foregroundStyle(SG.groundDim)
                }
            }
            Text(code)
                .font(SGFont.number(32))
                .monospacedDigit()
                .tracking(5)
                .foregroundStyle(SG.groundHi)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            if let note {
                Text(note).sgMono(10).foregroundStyle(SG.groundDim)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.leading, signal ? 20 : 16)
        .padding(.trailing, 16)
        .padding(.vertical, 14)
        .background {
            shape.fill(SG.ground2)
                .overlay(alignment: .leading) {
                    if signal {
                        Rectangle().fill(SG.coral).frame(width: 4).padding(.leading, SG.hair)
                    }
                }
                .clipShape(shape)
                .overlay(shape.strokeBorder(SG.groundHi, lineWidth: SG.hair))
        }
        .accessibilityElement(children: .combine)
    }
}

// MARK: Action list & focusable row

/// Scrollable cut-plate panel that clips numbered section headers and action rows to its 45° corners.
public struct SGActionList<Content: View>: View {
    var maxHeight: CGFloat?
    let content: () -> Content

    public init(maxHeight: CGFloat? = nil, @ViewBuilder content: @escaping () -> Content) {
        self.maxHeight = maxHeight; self.content = content
    }

    public var body: some View {
        let shape = ChamferRect(cut: SG.cutM)
        ScrollView(.vertical) {
            VStack(alignment: .leading, spacing: 3) {
                content()
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 2)
        }
        .frame(maxHeight: maxHeight)
        .padding(.vertical, 8)
        .background(SG.ground)
        .clipShape(shape)
        .overlay(shape.strokeBorder(SG.groundDim, lineWidth: SG.hair))
    }
}

/// Numbered section header inside an `SGActionList` ("01  ROUTING").
public struct SGActionSection: View {
    var index: String
    var title: String

    public init(_ index: String, _ title: String) {
        self.index = index; self.title = title
    }

    public var body: some View {
        VStack(spacing: 5) {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(index).sgMono(10).monospacedDigit().foregroundStyle(SG.groundHi)
                Text(title).sgCap(10.5).foregroundStyle(SG.groundDim)
                Spacer()
            }
            .padding(.horizontal, 4)
            Rectangle().fill(SG.ground3).frame(height: SG.hair)
        }
        .padding(.top, 6)
        .padding(.bottom, 2)
    }
}

/// Focusable cut-plate row inside an `SGActionList`. Active or focused rows invert to print with a coral bar.
public struct SGActionRow: View {
    var title: String
    var value: String?
    var showsChevron: Bool
    var isActive: Bool
    var action: () -> Void

    public init(_ title: String, value: String? = nil, chevron: Bool = true,
                isActive: Bool = false, action: @escaping () -> Void) {
        self.title = title; self.value = value; self.showsChevron = chevron
        self.isActive = isActive; self.action = action
    }

    public var body: some View {
        let shape = ChamferRect(cut: SG.cutS)
        Button {
            SGHaptics.tick()
            action()
        } label: {
            HStack(spacing: 10) {
                Text(title)
                    .font(SGFont.body(13.5))
                    .foregroundStyle(isActive ? SG.ground : SG.groundHi)
                    .lineLimit(1)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if let value {
                    Text(value)
                        .sgMono(10)
                        .foregroundStyle(isActive ? SG.inkDim : SG.groundDim)
                }
                if showsChevron {
                    Chevron()
                        .stroke(isActive ? SG.inkDim : SG.groundDim,
                                style: StrokeStyle(lineWidth: 1.6, lineCap: .square, lineJoin: .miter))
                        .frame(width: 11, height: 11)
                }
            }
            .padding(.leading, 14)
            .padding(.trailing, 12)
            .frame(minHeight: 38)
            .background {
                shape.fill(isActive ? SG.groundHi : SG.ground2)
                    .overlay(alignment: .leading) {
                        if isActive { Rectangle().fill(SG.coral).frame(width: 4) }
                    }
                    .clipShape(shape)
            }
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isActive ? [.isButton, .isSelected] : .isButton)
    }

    private struct Chevron: Shape {
        func path(in r: CGRect) -> Path {
            let s = min(r.width, r.height) / 100
            let ox = r.midX - 50 * s, oy = r.midY - 50 * s
            var p = Path()
            p.move(to: CGPoint(x: ox + 36 * s, y: oy + 18 * s))
            p.addLine(to: CGPoint(x: ox + 68 * s, y: oy + 50 * s))
            p.addLine(to: CGPoint(x: ox + 36 * s, y: oy + 82 * s))
            return p
        }
    }
}
