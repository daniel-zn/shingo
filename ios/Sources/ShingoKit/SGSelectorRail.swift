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

    private struct LayoutMetrics {
        let viewportW: CGFloat
        let tileW: CGFloat
        let contentW: CGFloat
        let maxScroll: CGFloat
        let hasOverflow: Bool
    }

    private func metrics(for width: CGFloat) -> LayoutMetrics {
        let viewportW = max(1, width)
        let effectiveVisible = viewportW < 520 ? min(visibleCount, 2) : visibleCount
        let computedTileW = (viewportW - spacing * CGFloat(effectiveVisible - 1)) / CGFloat(effectiveVisible)
        let tileW = max(minItemWidth, computedTileW)
        let contentW = items.isEmpty
            ? viewportW
            : CGFloat(items.count) * tileW + CGFloat(max(0, items.count - 1)) * spacing
        let maxScroll = max(0, contentW - viewportW)
        let hasOverflow = !items.isEmpty && maxScroll > 1
        return LayoutMetrics(
            viewportW: viewportW,
            tileW: tileW,
            contentW: contentW,
            maxScroll: maxScroll,
            hasOverflow: hasOverflow
        )
    }

    public var body: some View {
        let p = SGPalette.resolved(for: themeMode)
        GeometryReader { geo in
            let m = metrics(for: geo.size.width)
            let clampedOffset = min(max(scrollOffset, 0), m.maxScroll)
            let showLeftEdge = m.hasOverflow && clampedOffset > 1
            let showRightEdge = m.hasOverflow && (m.maxScroll - clampedOffset) > 1

            VStack(spacing: 0) {
                if items.isEmpty {
                    emptyPlate(palette: p)
                        .frame(width: m.viewportW, height: itemHeight)
                } else {
                    ZStack {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: spacing) {
                                ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
                                    let isActive = selection == item.id
                                    tile(item: item, index: index, isActive: isActive)
                                        .frame(width: m.tileW, height: itemHeight)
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
                        .frame(width: m.viewportW, height: itemHeight)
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
                    .frame(width: m.viewportW, height: itemHeight)
                }

                if m.hasOverflow {
                    let thumbW = max(24, m.viewportW * (m.viewportW / m.contentW))
                    let ratio = m.maxScroll > 0 ? clampedOffset / m.maxScroll : 0
                    let thumbX = ratio * max(0, m.viewportW - thumbW)
                    ZStack(alignment: .leading) {
                        Rectangle()
                            .fill(p.ground3)
                            .frame(width: m.viewportW, height: 3)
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
                Color.clear.preference(key: SGRailWidthKey.self, value: m.viewportW)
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
        let width = viewportWidth > 0 ? viewportWidth : 640
        return itemHeight + (metrics(for: width).hasOverflow ? 9 : 0)
    }

    private func tile(item: Item, index: Int, isActive: Bool) -> some View {
        let code = codeProvider(item, index)
        let title = labelProvider(item)
        let sub = isActive ? activeSublabelProvider(item) : sublabelProvider(item)

        return SGActionTile(
            code: code,
            label: title,
            sublabel: sub,
            signalBar: false,
            isSignalBlock: isActive,
            sublabelIsSignal: false,
            cut: cut,
            activeMark: true,
            fillsHeight: true,
            labelFont: SGFont.title(14.5),
            labelTracking: 14.5 * 0.03,
            labelLineLimit: 2,
            action: {
                selection = item.id
                onSelect?(item)
            },
            icon: {
                iconProvider(item)
            }
        )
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
