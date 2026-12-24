import SwiftUI

// MARK: - Control plates & standby cover
//
// Tactile grid control plates (action tile, linear cut-plate fader, split control cluster)
// and dimmed dark/night standby cover. Mirrors the "control plates" block of web/shingo.css.
// Zero easing: presses invert in a single step; fader dragging is strictly linear.

// MARK: - Stepped cut-plate button style (shared by tiles & clusters)

public struct SGPlateButtonStyle: ButtonStyle {
    public var cut: CGFloat
    public var isSignalBlock: Bool
    @Environment(\.sgThemeMode) private var themeMode

    public init(cut: CGFloat = 14, isSignalBlock: Bool = false) {
        self.cut = cut
        self.isSignalBlock = isSignalBlock
    }

    public func makeBody(configuration: Configuration) -> some View {
        let p = SGPalette.resolved(for: themeMode)
        let shape = ChamferRect(cut: cut)
        let pressed = configuration.isPressed
        let fill: Color = isSignalBlock ? (pressed ? p.coralDeep : p.coral) : (pressed ? p.ground : p.sage)
        let fg: Color = isSignalBlock ? p.inkFixed : (pressed ? p.groundHi : p.ink)

        configuration.label
            .foregroundStyle(fg)
            .background { shape.fill(fill) }
            .overlay {
                if pressed && !isSignalBlock {
                    shape.strokeBorder(p.groundHi, lineWidth: 2)
                }
            }
            .contentShape(shape)
            .onChange(of: pressed) { _, isDown in
                if isDown { SGHaptics.tick() }
            }
    }
}

// MARK: - Action cut-plate tile (.sg-tile)

/// Tactile grid control tile with serial code, optional icon/badge slot, hairline rule,
/// Heavy uppercase label, mono sub-label, optional coral signal bar or full coral active block,
/// and instant stepped press inversion.
public struct SGActionTile<Icon: View>: View {
    public var code: String
    public var label: String
    public var sublabel: String?
    public var signalBar: Bool
    public var isSignalBlock: Bool
    public var sublabelIsSignal: Bool
    public var cut: CGFloat
    public var action: () -> Void
    private let icon: Icon
    private let activeMark: Bool
    private let fillsHeight: Bool
    private let labelFont: Font
    private let labelTracking: CGFloat
    private let labelLineLimit: Int

    @Environment(\.sgThemeMode) private var themeMode

    public init(
        code: String,
        label: String,
        sublabel: String? = nil,
        signalBar: Bool = false,
        isSignalBlock: Bool = false,
        sublabelIsSignal: Bool = false,
        cut: CGFloat = 14,
        action: @escaping () -> Void = {},
        @ViewBuilder icon: () -> Icon
    ) {
        self.init(
            code: code,
            label: label,
            sublabel: sublabel,
            signalBar: signalBar,
            isSignalBlock: isSignalBlock,
            sublabelIsSignal: sublabelIsSignal,
            cut: cut,
            activeMark: false,
            fillsHeight: false,
            labelFont: SGFont.display(15),
            labelTracking: 15 * 0.03,
            labelLineLimit: 1,
            action: action,
            icon: icon
        )
    }

    init(
        code: String,
        label: String,
        sublabel: String?,
        signalBar: Bool,
        isSignalBlock: Bool,
        sublabelIsSignal: Bool,
        cut: CGFloat,
        activeMark: Bool,
        fillsHeight: Bool,
        labelFont: Font,
        labelTracking: CGFloat,
        labelLineLimit: Int,
        action: @escaping () -> Void,
        @ViewBuilder icon: () -> Icon
    ) {
        self.code = code
        self.label = label
        self.sublabel = sublabel
        self.signalBar = signalBar
        self.isSignalBlock = isSignalBlock
        self.sublabelIsSignal = sublabelIsSignal
        self.cut = cut
        self.activeMark = activeMark
        self.fillsHeight = fillsHeight
        self.labelFont = labelFont
        self.labelTracking = labelTracking
        self.labelLineLimit = labelLineLimit
        self.action = action
        self.icon = icon()
    }

    public var body: some View {
        let p = SGPalette.resolved(for: themeMode)
        Button(action: action) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .top, spacing: 8) {
                    VStack(alignment: .leading, spacing: 5) {
                        Text(code)
                            .sgMono(10)
                            .foregroundStyle(isSignalBlock ? p.inkFixed.opacity(0.75) : p.inkDim)
                        if signalBar && !isSignalBlock {
                            Rectangle()
                                .fill(p.coral)
                                .frame(width: 16, height: 5)
                        } else if isSignalBlock && activeMark {
                            Rectangle()
                                .fill(p.inkFixed)
                                .frame(width: 16, height: 6)
                                .accessibilityHidden(true)
                        }
                    }
                    Spacer(minLength: 4)
                    icon
                        .frame(width: 26, height: 26)
                        .sgNightFilter(themeMode == .night)
                }

                Spacer(minLength: 10)

                Rectangle()
                    .fill(isSignalBlock ? p.inkFixed.opacity(0.28) : p.sageLine.opacity(0.7))
                    .frame(height: 1)
                    .padding(.bottom, 10)

                Text(label)
                    .font(labelFont)
                    .textCase(.uppercase)
                    .tracking(labelTracking)
                    .lineLimit(labelLineLimit)
                    .multilineTextAlignment(.leading)

                if let sublabel, !sublabel.isEmpty {
                    Text(sublabel)
                        .sgMono(10)
                        .foregroundStyle(
                            isSignalBlock
                                ? p.inkFixed.opacity(0.75)
                                : (sublabelIsSignal ? p.signalPlate : p.inkDim)
                        )
                        .lineLimit(1)
                        .padding(.top, 5)
                }
            }
            .padding(.horizontal, 15)
            .padding(.vertical, 14)
            .frame(
                maxWidth: .infinity,
                minHeight: fillsHeight ? nil : 118,
                maxHeight: fillsHeight ? .infinity : nil,
                alignment: .leading
            )
        }
        .buttonStyle(SGPlateButtonStyle(cut: cut, isSignalBlock: isSignalBlock))
    }
}

public extension SGActionTile where Icon == EmptyView {
    init(
        code: String,
        label: String,
        sublabel: String? = nil,
        signalBar: Bool = false,
        isSignalBlock: Bool = false,
        sublabelIsSignal: Bool = false,
        cut: CGFloat = 14,
        action: @escaping () -> Void = {}
    ) {
        self.init(
            code: code,
            label: label,
            sublabel: sublabel,
            signalBar: signalBar,
            isSignalBlock: isSignalBlock,
            sublabelIsSignal: sublabelIsSignal,
            cut: cut,
            action: action,
            icon: { EmptyView() }
        )
    }
}

// MARK: - Cut-plate fader / linear slider (.sg-fader-plate / .sg-slider)

/// Wide cut-plate linear horizontal slider with chamfered reticle thumb, scale ticks,
/// live Heavy percentage readout and optional tap-to-mute coral block. Zero easing.
public struct SGFaderPlate: View {
    public var code: String
    public var label: String
    @Binding public var value: Double
    @Binding public var isMuted: Bool
    public var hint: String
    public var cut: CGFloat
    public var onToggleMute: (() -> Void)?

    @Environment(\.sgThemeMode) private var themeMode

    public init(
        code: String,
        label: String,
        value: Binding<Double>,
        isMuted: Binding<Bool> = .constant(false),
        hint: String = "SLIDE TO ADJUST · TAP LABEL TO MUTE",
        cut: CGFloat = 14,
        onToggleMute: (() -> Void)? = nil
    ) {
        self.code = code
        self.label = label
        self._value = value
        self._isMuted = isMuted
        self.hint = hint
        self.cut = cut
        self.onToggleMute = onToggleMute
    }

    public var body: some View {
        let p = SGPalette.resolved(for: themeMode)
        let clamped = min(max(value, 0), 1)
        let pct = Int((clamped * 100).rounded())

        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .center, spacing: 12) {
                Button {
                    if let onToggleMute {
                        onToggleMute()
                    } else {
                        isMuted.toggle()
                    }
                    SGHaptics.tick()
                } label: {
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        Text(code).sgMono(10).foregroundStyle(p.inkDim)
                        Text(label)
                            .font(SGFont.title(15))
                            .textCase(.uppercase)
                            .tracking(15 * 0.04)
                            .foregroundStyle(p.ink)
                    }
                }
                .buttonStyle(.plain)

                Spacer(minLength: 8)

                if isMuted {
                    Text("MUTED")
                        .sgCap(10.5)
                        .foregroundStyle(p.inkFixed)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 4)
                        .background(ChamferRect(cut: 6).fill(p.coral))
                } else {
                    Text("\(pct)%")
                        .font(SGFont.display(22))
                        .monospacedDigit()
                        .foregroundStyle(p.ink)
                }
            }
            .frame(minHeight: 24)

            GeometryReader { g in
                let w = max(1, g.size.width)
                let x = w * clamped
                ZStack(alignment: .leading) {
                    Rectangle().fill(p.sageGhost)
                    if isMuted {
                        HazardFill(a: p.ink, b: .clear, period: 7)
                    }
                    Rectangle()
                        .fill(p.ink)
                        .opacity(isMuted ? 0.16 : 1)
                        .frame(width: x)
                    Rectangle()
                        .strokeBorder(p.ink, lineWidth: SG.hair)
                }
                .frame(height: 18)
                .frame(maxHeight: .infinity, alignment: .center)
                .overlay(alignment: .leading) {
                    ChamferRect(cut: 3.5)
                        .fill(p.ink)
                        .overlay {
                            Rectangle()
                                .fill(p.sage)
                                .frame(width: 2)
                                .padding(.vertical, 5)
                        }
                        .frame(width: 14, height: 28)
                        .opacity(isMuted ? 0.45 : 1)
                        .offset(x: min(max(0, x - 7), max(0, w - 14)))
                }
                .contentShape(Rectangle())
                .gesture(
                    DragGesture(minimumDistance: 0)
                        .onChanged { drag in
                            let next = min(max(Double(drag.location.x / w), 0), 1)
                            value = next
                            if isMuted { isMuted = false }
                        }
                )
            }
            .frame(height: 28)

            HStack {
                ForEach(0..<5, id: \.self) { i in
                    Rectangle()
                        .fill(i.isMultiple(of: 2) ? p.ink.opacity(0.65) : p.inkDim)
                        .frame(width: 1.5, height: i.isMultiple(of: 2) ? 7 : 5)
                    if i < 4 { Spacer(minLength: 0) }
                }
            }
            .padding(.horizontal, 1)

            if !hint.isEmpty {
                Text(hint).sgMono(10).foregroundStyle(p.inkDim)
            }
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 14)
        .background(ChamferRect(cut: cut).fill(p.sage))
        .accessibilityElement(children: .combine)
        .accessibilityLabel(label)
        .accessibilityValue(isMuted ? "Muted" : "\(pct) percent")
        .accessibilityAdjustableAction { direction in
            switch direction {
            case .increment: value = min(1, value + 0.05); isMuted = false
            case .decrement: value = max(0, value - 0.05); isMuted = false
            @unknown default: break
            }
        }
    }
}

public typealias SGSlider = SGFaderPlate

// MARK: - Split control cluster (.sg-cluster)

/// Compound grid cell subdivided into a primary top cut-plate (52%) over two secondary
/// bottom cut-plates (48%, 50/50 split) separated by a 6 pt gutter.
public struct SGSplitCluster<PrimaryIcon: View, LeadingIcon: View, TrailingIcon: View>: View {
    public var code: String
    public var primaryLabel: String
    public var leadingLabel: String
    public var trailingLabel: String
    public var gutter: CGFloat
    public var onPrimary: () -> Void
    public var onLeading: () -> Void
    public var onTrailing: () -> Void

    private let primaryIcon: PrimaryIcon
    private let leadingIcon: LeadingIcon
    private let trailingIcon: TrailingIcon

    @Environment(\.sgThemeMode) private var themeMode

    public init(
        code: String,
        primaryLabel: String,
        leadingLabel: String,
        trailingLabel: String,
        gutter: CGFloat = 6,
        onPrimary: @escaping () -> Void = {},
        onLeading: @escaping () -> Void = {},
        onTrailing: @escaping () -> Void = {},
        @ViewBuilder primaryIcon: () -> PrimaryIcon,
        @ViewBuilder leadingIcon: () -> LeadingIcon,
        @ViewBuilder trailingIcon: () -> TrailingIcon
    ) {
        self.code = code
        self.primaryLabel = primaryLabel
        self.leadingLabel = leadingLabel
        self.trailingLabel = trailingLabel
        self.gutter = gutter
        self.onPrimary = onPrimary
        self.onLeading = onLeading
        self.onTrailing = onTrailing
        self.primaryIcon = primaryIcon()
        self.leadingIcon = leadingIcon()
        self.trailingIcon = trailingIcon()
    }

    public var body: some View {
        let p = SGPalette.resolved(for: themeMode)
        GeometryReader { g in
            let availH = max(0, g.size.height - gutter)
            let topH = availH * 0.52
            let botH = availH - topH
            VStack(spacing: gutter) {
                Button(action: onPrimary) {
                    VStack(alignment: .leading, spacing: 0) {
                        HStack(alignment: .center) {
                            Text(code).sgMono(10).foregroundStyle(p.inkDim)
                            Spacer(minLength: 4)
                            primaryIcon.frame(width: 18, height: 18)
                        }
                        Spacer(minLength: 4)
                        Text(primaryLabel)
                            .font(SGFont.title(14))
                            .textCase(.uppercase)
                            .tracking(14 * 0.04)
                            .lineLimit(1)
                    }
                    .padding(.horizontal, 14)
                    .padding(.vertical, 11)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                }
                .buttonStyle(SGPlateButtonStyle(cut: 10))
                .frame(height: topH)

                HStack(spacing: gutter) {
                    Button(action: onLeading) {
                        VStack(spacing: 5) {
                            leadingIcon.frame(width: 18, height: 18)
                            Text(leadingLabel).sgCap(10.5).lineLimit(1)
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                    }
                    .buttonStyle(SGPlateButtonStyle(cut: 9))

                    Button(action: onTrailing) {
                        VStack(spacing: 5) {
                            trailingIcon.frame(width: 18, height: 18)
                            Text(trailingLabel).sgCap(10.5).lineLimit(1)
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                    }
                    .buttonStyle(SGPlateButtonStyle(cut: 9))
                }
                .frame(height: botH)
            }
        }
        .frame(minHeight: 152)
    }
}

// MARK: - Standby cover (.sg-standby)

/// Full-bleed dimmed dark/night diagonal-stripe standby cover with hollow diamond mark,
/// strictly 12-hour Shingo Grid Heavy clock (`9:41 PM`), muted telemetry line and optional
/// single coral alert line.
public struct SGStandbyCover: View {
    public var time: String
    public var telemetry: String
    public var alert: String?
    public var nightMode: Bool?
    public var onWake: (() -> Void)?

    @Environment(\.sgThemeMode) private var themeMode

    public init(
        time: String,
        telemetry: String = "STANDBY · TAP TO WAKE",
        alert: String? = nil,
        nightMode: Bool? = nil,
        onWake: (() -> Void)? = nil
    ) {
        self.time = time
        self.telemetry = telemetry
        self.alert = alert
        self.nightMode = nightMode
        self.onWake = onWake
    }

    public var body: some View {
        let isNight = nightMode ?? (themeMode == .night)
        let bg = isNight ? Color(hex: 0x0D0B09) : Color(hex: 0x0B0B0A)
        let stripe = isNight ? Color(hex: 0x17130F) : Color(hex: 0x151613)
        let mark = isNight ? Color(hex: 0x2F2920) : Color(hex: 0x2E2F2A)
        let hi = isNight ? Color(hex: 0xC6B491) : Color(hex: 0xC9CCC2)
        let dim = isNight ? Color(hex: 0x8A7C62) : Color(hex: 0x7C7E76)
        let coral = isNight ? Color(hex: 0xEE6448) : Color(hex: 0xFF715E)

        let (digits, meridiem) = splitMeridiem(time)

        ZStack {
            Canvas { ctx, size in
                ctx.clip(to: Path(CGRect(origin: .zero, size: size)))
                ctx.fill(Path(CGRect(origin: .zero, size: size)), with: .color(bg))
                let period: CGFloat = 12
                var x = -size.height
                while x < size.width + size.height {
                    var path = Path()
                    path.move(to: CGPoint(x: x, y: size.height))
                    path.addLine(to: CGPoint(x: x + 1.5, y: size.height))
                    path.addLine(to: CGPoint(x: x + 1.5 + size.height, y: 0))
                    path.addLine(to: CGPoint(x: x + size.height, y: 0))
                    path.closeSubpath()
                    ctx.fill(path, with: .color(stripe))
                    x += period
                }
            }
            .accessibilityHidden(true)

            VStack(spacing: 14) {
                DiamondMark()
                    .fill(mark, style: FillStyle(eoFill: true))
                    .frame(width: 26, height: 26)

                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text(digits)
                        .font(SGFont.display(62))
                        .monospacedDigit()
                        .foregroundStyle(hi)
                    if let meridiem {
                        Text(meridiem)
                            .font(SGFont.cap(16))
                            .textCase(.uppercase)
                            .tracking(16 * 0.08)
                            .foregroundStyle(dim)
                    }
                }

                Text(telemetry)
                    .sgMono(10)
                    .foregroundStyle(dim)

                if let alert, !alert.isEmpty {
                    HStack(spacing: 7) {
                        SGHardX()
                            .fill(coral)
                            .frame(width: 12, height: 12)
                        Text(alert)
                            .sgMono(10.5)
                            .foregroundStyle(coral)
                    }
                }
            }
            .padding(.horizontal, 24)
            .padding(.vertical, 32)
        }
        .contentShape(Rectangle())
        .onTapGesture { onWake?() }
        .accessibilityElement(children: .combine)
    }

    private func splitMeridiem(_ raw: String) -> (String, String?) {
        let trimmed = raw.trimmingCharacters(in: .whitespaces)
        if trimmed.hasSuffix(" AM") || trimmed.hasSuffix(" PM") {
            let idx = trimmed.index(trimmed.endIndex, offsetBy: -2)
            return (String(trimmed[..<trimmed.index(before: idx)]), String(trimmed[idx...]))
        }
        return (trimmed, nil)
    }
}
