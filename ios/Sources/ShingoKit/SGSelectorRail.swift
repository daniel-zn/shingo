import SwiftUI

// MARK: - Swipeable selector rail (.sg-rail)
//
// Continuously scrollable N-up (default 4-up) horizontal cut-plate tile rail with active
// coral state + shape indicator, crisp edge overflow ticks, and a 3 pt hairline scroll-track
// indicator with proportional thumb. Zero easing: presses invert in a single step and scroll
// tracking is direct/linear (iOS 17 API via PreferenceKey).

/// Default item model for `SGSelectorRail`.
public struct SGSelectorRailItem: Identifiable, Hashable, Sendable {
    public let id: String
    public var code: String
    public var label: String
    public var sublabel: String
    public var activeSublabel: String
    public var systemImage: String?

    public init(
        id: String,
        code: String,
        label: String,
        sublabel: String,
        activeSublabel: String = "ACTIVE",
        systemImage: String? = nil
    ) {
        self.id = id
        self.code = code
        self.label = label
        self.sublabel = sublabel
        self.activeSublabel = activeSublabel
        self.systemImage = systemImage
    }
}

private struct SGRailScrollOffsetKey: PreferenceKey {
    static var defaultValue: CGFloat = 0
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
        value = nextValue()
    }
}

private struct SGRailWidthKey: PreferenceKey {
    static var defaultValue: CGFloat = 0
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
        value = nextValue()
    }
}

/// Continuously swipeable horizontal selector rail (4-up by default) mirroring `.sg-rail`
/// in `web/shingo.css`. Supports dark, light, and night modes via `sgThemeMode`.
public struct SGSelectorRail<Item: Identifiable, Icon: View>: View {
    public let items: [Item]
    @Binding public var selection: Item.ID?
    public var visibleCount: Int
    public var spacing: CGFloat
    public var itemHeight: CGFloat
    public var minItemWidth: CGFloat
    public var cut: CGFloat
    public var emptyTitle: String
    public var emptySubtitle: String
    private let codeProvider: (Item, Int) -> String
    private let labelProvider: (Item) -> String
    private let sublabelProvider: (Item) -> String
    private let activeSublabelProvider: (Item) -> String
    private let iconProvider: (Item) -> Icon
    private let onSelect: ((Item) -> Void)?

    @State private var scrollOffset: CGFloat = 0
    @State private var viewportWidth: CGFloat = 0
    @Environment(\.sgThemeMode) private var themeMode

    public init(
        items: [Item],
        selection: Binding<Item.ID?>,
        visibleCount: Int = 4,
        spacing: CGFloat = 14,
        itemHeight: CGFloat = 128,
        minItemWidth: CGFloat = 132,
        cut: CGFloat = 14,
        emptyTitle: String = "NO ITEMS",
        emptySubtitle: String = "NONE AVAILABLE",
        code: @escaping (Item, Int) -> String = { _, idx in String(format: "S·%02d", idx + 1) },
        label: @escaping (Item) -> String,
        sublabel: @escaping (Item) -> String,
        activeSublabel: @escaping (Item) -> String = { _ in "ACTIVE" },
        onSelect: ((Item) -> Void)? = nil,
        @ViewBuilder icon: @escaping (Item) -> Icon
    ) {
        self.items = items
        self._selection = selection
        self.visibleCount = max(1, visibleCount)
        self.spacing = spacing
        self.itemHeight = itemHeight
        self.minItemWidth = minItemWidth
        self.cut = cut
        self.emptyTitle = emptyTitle
        self.emptySubtitle = emptySubtitle
        self.codeProvider = code
        self.labelProvider = label
        self.sublabelProvider = sublabel
        self.activeSublabelProvider = activeSublabel
        self.iconProvider = icon
        self.onSelect = onSelect
    }

    public var body: some View {
        let p = SGPalette.resolved(for: themeMode)
        GeometryReader { geo in
            let viewportW = max(1, geo.size.width)
            let effectiveVisible = viewportW < 520 ? min(visibleCount, 2) : visibleCount
            let computedTileW = (viewportW - spacing * CGFloat(effectiveVisible - 1)) / CGFloat(effectiveVisible)
            let tileW = max(minItemWidth, computedTileW)
            let contentW = items.isEmpty
                ? viewportW
                : CGFloat(items.count) * tileW + CGFloat(max(0, items.count - 1)) * spacing
            let maxScroll = max(0, contentW - viewportW)
            let hasOverflow = !items.isEmpty && maxScroll > 1
            let clampedOffset = min(max(scrollOffset, 0), maxScroll)
            let showLeftEdge = hasOverflow && clampedOffset > 1
            let showRightEdge = hasOverflow && (maxScroll - clampedOffset) > 1

            VStack(spacing: 0) {
                if items.isEmpty {
                    emptyPlate(palette: p)
                        .frame(width: viewportW, height: itemHeight)
                } else {
                    ZStack {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: spacing) {
                                ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                                    let isActive = selection == item.id
                                    tile(item: item, index: index, isActive: isActive, palette: p)
                                        .frame(width: tileW, height: itemHeight)
                                }
                            }
                            .background {
                                GeometryReader { inner in
                                    Color.clear.preference(
                                        key: SGRailScrollOffsetKey.self,
                                        value: -inner.frame(in: .named("sgRailScroll")).minX
                                    )
                                }
                            }
                        }
                        .coordinateSpace(name: "sgRailScroll")
                        .onPreferenceChange(SGRailScrollOffsetKey.self) { offset in
                            scrollOffset = offset
                        }
                        .frame(width: viewportW, height: itemHeight)
                        .clipped()

                        if showLeftEdge {
                            HStack {
                                Rectangle()
                                    .fill(p.groundHi)
                                    .frame(width: 2)
                                Spacer(minLength: 0)
                            }
                            .allowsHitTesting(false)
                        }
                        if showRightEdge {
                            HStack {
                                Spacer(minLength: 0)
                                Rectangle()
                                    .fill(p.groundHi)
                                    .frame(width: 2)
                            }
                            .allowsHitTesting(false)
                        }
                    }
                    .frame(width: viewportW, height: itemHeight)
                }

                if hasOverflow {
                    let thumbW = max(24, viewportW * (viewportW / contentW))
                    let ratio = maxScroll > 0 ? clampedOffset / maxScroll : 0
                    let thumbX = ratio * max(0, viewportW - thumbW)
                    ZStack(alignment: .leading) {
                        Rectangle()
                            .fill(p.ground3)
                            .frame(width: viewportW, height: 3)
                        Rectangle()
                            .fill(p.groundHi)
                            .frame(width: thumbW, height: 3)
                            .offset(x: thumbX)
                    }
                    .padding(.top, 6)
                    .accessibilityHidden(true)
                }
            }
            .background {
                Color.clear.preference(key: SGRailWidthKey.self, value: viewportW)
            }
        }
        .onPreferenceChange(SGRailWidthKey.self) { width in
            if abs(viewportWidth - width) > 0.5 {
                viewportWidth = width
            }
        }
        .frame(height: outerHeight)
    }

    private var outerHeight: CGFloat {
        guard !items.isEmpty else { return itemHeight }
        let width = viewportWidth > 0 ? viewportWidth : 640
        let effectiveVisible = width < 520 ? min(visibleCount, 2) : visibleCount
        let computedTileW = (width - spacing * CGFloat(effectiveVisible - 1)) / CGFloat(effectiveVisible)
        let tileW = max(minItemWidth, computedTileW)
        let contentW = CGFloat(items.count) * tileW + CGFloat(max(0, items.count - 1)) * spacing
        return itemHeight + (contentW - width > 1 ? 9 : 0)
    }

    private func tile(item: Item, index: Int, isActive: Bool, palette p: SGPalette) -> some View {
        let code = codeProvider(item, index)
        let title = labelProvider(item)
        let sub = isActive ? activeSublabelProvider(item) : sublabelProvider(item)

        return Button {
            selection = item.id
            onSelect?(item)
        } label: {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .top, spacing: 8) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(code)
                            .sgMono(10.5)
                            .foregroundStyle(isActive ? p.inkFixed.opacity(0.78) : p.inkDim)
                        if isActive {
                            Rectangle()
                                .fill(p.inkFixed)
                                .frame(width: 16, height: 6)
                                .accessibilityHidden(true)
                        }
                    }
                    Spacer(minLength: 4)
                    iconProvider(item)
                        .frame(width: 24, height: 24)
                        .sgNightFilter(themeMode == .night)
                }

                Spacer(minLength: 8)

                Rectangle()
                    .fill(isActive ? p.inkFixed.opacity(0.27) : p.sageLine.opacity(0.7))
                    .frame(height: 1)
                    .padding(.bottom, 9)

                Text(title)
                    .font(SGFont.title(14.5))
                    .textCase(.uppercase)
                    .tracking(14.5 * 0.03)
                    .lineLimit(2)
                    .multilineTextAlignment(.leading)

                Text(sub)
                    .sgMono(10)
                    .foregroundStyle(isActive ? p.inkFixed.opacity(0.78) : p.inkDim)
                    .lineLimit(1)
                    .padding(.top, 5)
            }
            .padding(.horizontal, 15)
            .padding(.vertical, 13)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
        .buttonStyle(SGPlateButtonStyle(cut: cut, isSignalBlock: isActive))
        .accessibilityLabel("\(code), \(title), \(sub)")
        .accessibilityAddTraits(isActive ? [.isSelected] : [])
    }

    private func emptyPlate(palette p: SGPalette) -> some View {
        let shape = ChamferRect(cut: cut)
        return VStack(spacing: 6) {
            Text(emptyTitle)
                .font(SGFont.title(14.5))
                .textCase(.uppercase)
                .tracking(14.5 * 0.04)
                .foregroundStyle(p.groundHi)
            Text(emptySubtitle)
                .sgMono(10)
                .foregroundStyle(p.groundDim)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { shape.fill(p.ground) }
        .overlay { shape.strokeBorder(p.ground3, lineWidth: SG.hair) }
    }
}

public extension SGSelectorRail where Icon == EmptyView {
    init(
        items: [Item],
        selection: Binding<Item.ID?>,
        visibleCount: Int = 4,
        spacing: CGFloat = 14,
        itemHeight: CGFloat = 128,
        minItemWidth: CGFloat = 132,
        cut: CGFloat = 14,
        emptyTitle: String = "NO ITEMS",
        emptySubtitle: String = "NONE AVAILABLE",
        code: @escaping (Item, Int) -> String = { _, idx in String(format: "S·%02d", idx + 1) },
        label: @escaping (Item) -> String,
        sublabel: @escaping (Item) -> String,
        activeSublabel: @escaping (Item) -> String = { _ in "ACTIVE" },
        onSelect: ((Item) -> Void)? = nil
    ) {
        self.init(
            items: items,
            selection: selection,
            visibleCount: visibleCount,
            spacing: spacing,
            itemHeight: itemHeight,
            minItemWidth: minItemWidth,
            cut: cut,
            emptyTitle: emptyTitle,
            emptySubtitle: emptySubtitle,
            code: code,
            label: label,
            sublabel: sublabel,
            activeSublabel: activeSublabel,
            onSelect: onSelect,
            icon: { _ in EmptyView() }
        )
    }
}

public extension SGSelectorRail where Item == SGSelectorRailItem, Icon == AnyView {
    init(
        items: [SGSelectorRailItem],
        selection: Binding<String?>,
        visibleCount: Int = 4,
        spacing: CGFloat = 14,
        itemHeight: CGFloat = 128,
        minItemWidth: CGFloat = 132,
        cut: CGFloat = 14,
        emptyTitle: String = "NO ITEMS",
        emptySubtitle: String = "NONE AVAILABLE",
        onSelect: ((SGSelectorRailItem) -> Void)? = nil
    ) {
        self.init(
            items: items,
            selection: selection,
            visibleCount: visibleCount,
            spacing: spacing,
            itemHeight: itemHeight,
            minItemWidth: minItemWidth,
            cut: cut,
            emptyTitle: emptyTitle,
            emptySubtitle: emptySubtitle,
            code: { item, _ in item.code },
            label: { $0.label },
            sublabel: { $0.sublabel },
            activeSublabel: { $0.activeSublabel },
            onSelect: onSelect,
            icon: { item in
                if let name = item.systemImage {
                    return AnyView(
                        Image(systemName: name)
                            .resizable()
                            .scaledToFit()
                            .padding(2)
                    )
                }
                return AnyView(EmptyView())
            }
        )
    }
}
