import SwiftUI

// MARK: - Overlays
//
// Nothing floats, so nothing casts a shadow or blurs what is behind it. An overlay is a second
// sheet laid on the first: the page under it is screened back with the 45° hatch, in the ground
// ink. Dialog, menu, command palette and the key you hold. Mirrors the "overlays" block of
// web/shingo.css and `shingo.dialog`, `shingo.palette`, `data-menu` and `data-hold` on the web.

/// The page, screened back: ground ink in a 45° hatch, dense enough that nothing under it reads.
struct SGScreenedBack: View {
    @Environment(\.sgThemeMode) private var mode
    var body: some View {
        SGScreenFill(ink: SGPalette.resolved(for: mode).ground, line: 4.5, period: 6)
            .ignoresSafeArea()
            .contentShape(Rectangle())
    }
}

// MARK: Dialog

/// One answer in a dialog. List the one that keeps things as they are first and the action last.
public struct SGDialogAction: Identifiable {
    public let id = UUID()
    let title: String, kind: SGButtonStyle.Kind?, action: () -> Void
    public init(_ title: String, kind: SGButtonStyle.Kind? = nil, action: @escaping () -> Void = {}) { self.title = title; self.kind = kind; self.action = action }
}

private struct SGDialogSheet: View {
    @Binding var isPresented: Bool
    let code: String, title: String, message: String, actions: [SGDialogAction]
    @Environment(\.sgThemeMode) private var mode
    @AccessibilityFocusState private var onTitle: Bool
    init(isPresented: Binding<Bool>, code: String, title: String, message: String, actions: [SGDialogAction]) {
        _isPresented = isPresented; self.code = code; self.title = title; self.message = message; self.actions = actions
    }
    var body: some View {
        let p = SGPalette.resolved(for: mode), sheet = ChamferRect(cut: SG.cutL)
        ZStack {
            SGScreenedBack().onTapGesture { isPresented = false }.accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 16) {
                HStack(alignment: .bottom, spacing: 10) {
                    if !code.isEmpty { SGCode(code) }
                    Text(title).sgWordmark(26).foregroundStyle(p.groundHi).fixedSize(horizontal: false, vertical: true)
                        .accessibilityAddTraits(.isHeader).accessibilityFocused($onTitle)
                }
                HazardBar()
                Text(message).font(SGFont.body(15)).lineSpacing(4).foregroundStyle(p.onGround).fixedSize(horizontal: false, vertical: true)
                // side by side when they fit, one over the other when they do not
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 10) { Spacer(minLength: 0); buttons(p) }
                    VStack(spacing: 10) { buttons(p, wide: true) }
                }
                .padding(.trailing, 4)
            }
            .padding(26)
            .background(sheet.fill(p.ground).overlay(sheet.strokeBorder(p.groundHi, lineWidth: 2)))
            .frame(maxWidth: 480)
            .padding(16)
            .accessibilityElement(children: .contain)
            .accessibilityAddTraits(.isModal)
            .accessibilityAction(.escape) { isPresented = false }
        }
        .onAppear { onTitle = true }
    }
    @ViewBuilder private func buttons(_ p: SGPalette, wide: Bool = false) -> some View {
        ForEach(actions) { a in
            Button { isPresented = false; SGHaptics.tick(); a.action() } label: { Text(a.title).frame(maxWidth: wide ? .infinity : nil) }
                .buttonStyle(SGButtonStyle(a.kind ?? (a.id == actions.last?.id ? .print : .ghost), ghostColor: p.groundHi))
        }
    }
}

public extension View {
    /// Asks before something that cannot be taken back. Attach it to the screen's root, so the hatch covers the page.
    ///
    ///     .sgDialog(isPresented: $asking, code: "AX·12", title: "Drain relay Lyon?",
    ///               message: "Three routes move to Porto.",
    ///               actions: [SGDialogAction("Keep it"), SGDialogAction("Drain Lyon") { drain() }])
    func sgDialog(isPresented: Binding<Bool>, code: String = "", title: String, message: String, actions: [SGDialogAction]) -> some View {
        accessibilityHidden(isPresented.wrappedValue)
            .overlay { if isPresented.wrappedValue { SGDialogSheet(isPresented: isPresented, code: code, title: title, message: message, actions: actions).transition(.identity) } }
    }
}

// MARK: Menu

/// A control that opens an action list under itself. The list closes on a choice or on the next tap anywhere.
/// It draws outside its own frame: give the row it sits in a higher `zIndex` than what follows it.
///
///     SGMenu("Relay 03", items: [.init("Trace route") { … }, .init("Drain relay") { … }])
public struct SGMenu: View {
    public struct Item: Identifiable {
        public let id = UUID()
        let title: String, value: String?, action: () -> Void
        public init(_ title: String, value: String? = nil, action: @escaping () -> Void) { self.title = title; self.value = value; self.action = action }
    }
    var title: String; var items: [Item]
    @State private var open = false
    public init(_ title: String, items: [Item]) { self.title = title; self.items = items }
    public var body: some View {
        Button(title) { open.toggle(); SGHaptics.tick() }
            .buttonStyle(SGButtonStyle(.ghost))
            .accessibilityHint(Text(open ? "Closes the menu" : "Opens a menu"))
            .overlay(alignment: .topLeading) {
                if open {
                    ZStack(alignment: .topLeading) {
                        Color.clear.contentShape(Rectangle()).frame(width: 4000, height: 4000).offset(x: -2000, y: -2000)
                            .onTapGesture { open = false }.accessibilityHidden(true)
                        SGActionList {
                            ForEach(items) { it in
                                SGActionRow(it.title, value: it.value, chevron: false) { open = false; it.action() }
                            }
                        }
                        .frame(width: 240).fixedSize(horizontal: false, vertical: true)
                        .offset(y: 54)
                        .accessibilityAction(.escape) { open = false }
                    }
                    .frame(width: 1, height: 1, alignment: .topLeading)
                    .transition(.identity)
                }
            }
            .zIndex(open ? 1 : 0)
    }
}

// MARK: Command palette

/// A place or a command the palette can run. `words` holds the other names people type for it;
/// a `deep` command stays out of the opening list and shows once it is searched for.
public struct SGCommand: Identifiable {
    public let id = UUID()
    let group: String, title: String, hint: String?, words: String, deep: Bool, run: () -> Void
    public init(_ title: String, group: String, hint: String? = nil, words: String = "", deep: Bool = false, run: @escaping () -> Void) {
        self.title = title; self.group = group; self.hint = hint; self.words = words; self.deep = deep; self.run = run
    }
    /// A word start beats a middle, a middle beats loose letters; nil means no match. Same order as the web's palette.
    func score(_ query: String) -> Int? {
        let label = title.lowercased(), all = (title + " " + words + " " + (hint ?? "")).lowercased()
        var total = 0
        for word in query.lowercased().split(separator: " ").map(String.init) {
            if label.hasPrefix(word) { total += 100 }
            else if label.contains(" " + word) { total += 70 }
            else if label.contains(word) { total += 40 }
            else if all.contains(" " + word) { total += 30 }
            else if all.contains(word) { total += 12 }
            else {
                guard word.count >= 3 else { return nil }
                var rest = Substring(word)
                for c in label where c == rest.first { rest = rest.dropFirst() }
                guard rest.isEmpty else { return nil }
                total += 4
            }
        }
        return total
    }
}

private struct SGCommandSheet: View {
    @Binding var isPresented: Bool
    let commands: [SGCommand]
    @State private var query = ""
    @State private var cursor = 0
    @FocusState private var typing: Bool
    @Environment(\.sgThemeMode) private var mode
    init(isPresented: Binding<Bool>, commands: [SGCommand]) { _isPresented = isPresented; self.commands = commands }
    private var shown: [SGCommand] {
        let q = query.trimmingCharacters(in: .whitespaces)
        guard !q.isEmpty else { return commands.filter { !$0.deep } }
        let ranked = commands.compactMap { c in c.score(q).map { (c, $0) } }
        return ranked.sorted { $0.1 != $1.1 ? $0.1 > $1.1 : $0.0.title.count < $1.0.title.count }.prefix(40).map { $0.0 }
    }
    var body: some View {
        let p = SGPalette.resolved(for: mode), sheet = ChamferRect(cut: SG.cutL), list = shown
        ZStack(alignment: .top) {
            SGScreenedBack().onTapGesture { isPresented = false }.accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 12) {
                    SGIcon(.scan).frame(width: 20, height: 20).foregroundStyle(p.groundHi).accessibilityHidden(true)
                    TextField("", text: $query, prompt: Text("Type a command or a place").foregroundStyle(p.groundDim))
                        .font(SGFont.body(18)).foregroundStyle(p.groundHi).focused($typing)
                        .autocorrectionDisabled().textInputAutocapitalization(.never).submitLabel(.go)
                        .onSubmit { if list.indices.contains(cursor) { run(list[cursor]) } }
                        .accessibilityLabel(Text("Search commands"))
                    Button("Close") { isPresented = false }.buttonStyle(.plain).sgMono(10).foregroundStyle(p.groundDim).keyboardShortcut(.cancelAction)
                }
                .padding(.leading, 26).padding(.trailing, 20).padding(.top, 20).padding(.bottom, 12)
                Rectangle().fill(p.groundHi).frame(height: SG.hair).padding(.leading, 26).padding(.trailing, 20)
                ScrollViewReader { reader in
                    ScrollView {
                        VStack(alignment: .leading, spacing: 3) {
                            ForEach(Array(list.enumerated()), id: \.element.id) { i, c in
                                if query.isEmpty && (i == 0 || list[i - 1].group != c.group) {
                                    Text(c.group).sgCap(10.5).foregroundStyle(p.groundDim).padding(.top, 8).padding(.leading, 4).accessibilityAddTraits(.isHeader)
                                }
                                SGActionRow(c.title, value: c.hint ?? (query.isEmpty ? nil : c.group), chevron: false, isActive: i == cursor) { run(c) }.id(c.id)
                            }
                            if list.isEmpty { Text("Nothing matches “\(query)”. Try a shorter word.").font(SGFont.body(14)).foregroundStyle(p.onGround).padding(.vertical, 20) }
                        }
                        .padding(.horizontal, 20).padding(.vertical, 8)
                    }
                    .onChange(of: cursor) { _, i in if list.indices.contains(i) { reader.scrollTo(list[i].id) } }
                }
                .frame(maxHeight: 380)
                .padding(.bottom, 18)
            }
            .background(sheet.fill(p.ground).overlay(sheet.strokeBorder(p.groundHi, lineWidth: 2)))
            .frame(maxWidth: 620)
            .padding(.horizontal, 12).padding(.top, 40)
            .accessibilityElement(children: .contain)
            .accessibilityAddTraits(.isModal)
            .accessibilityAction(.escape) { isPresented = false }
        }
        .onAppear { typing = true }
        .onChange(of: query) { _, _ in cursor = 0 }
        .onKeyPress(.downArrow) { move(1, list.count) }
        .onKeyPress(.upArrow) { move(-1, list.count) }
    }
    private func move(_ d: Int, _ n: Int) -> KeyPress.Result {
        guard n > 0 else { return .ignored }
        cursor = (cursor + d + n) % n
        return .handled
    }
    private func run(_ c: SGCommand) { isPresented = false; SGHaptics.tick(); c.run() }
}

public extension View {
    /// Every place and command under one search field. ⌘K opens it on a hardware keyboard; give touch a button that sets `isPresented`.
    /// Attach it to the app's root.
    func sgCommandPalette(isPresented: Binding<Bool>, commands: [SGCommand]) -> some View {
        accessibilityHidden(isPresented.wrappedValue)
            .background {
                Button("Command palette") { isPresented.wrappedValue.toggle() }
                    .keyboardShortcut("k", modifiers: .command).opacity(0).accessibilityHidden(true)
            }
            .overlay { if isPresented.wrappedValue { SGCommandSheet(isPresented: isPresented, commands: commands).transition(.identity) } }
    }
}

// MARK: Hold to confirm

/// The keycap that says HOLD 1 S and means it: the plate fills at an even speed and fires at the end.
/// Letting go early does nothing. With Reduce Motion on it fills in quarters. VoiceOver activates it directly.
public struct SGHoldKey: View {
    var title: String; var seconds: Double; var hint: String?; var action: () -> Void
    @State private var fill: CGFloat = 0
    @State private var filling: Task<Void, Never>?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.sgThemeMode) private var mode
    public init(_ title: String, seconds: Double = 1, hint: String? = nil, action: @escaping () -> Void) {
        self.title = title; self.seconds = seconds; self.hint = hint; self.action = action
    }
    public var body: some View {
        let p = SGPalette.resolved(for: mode), plate = ChamferRect(cut: 14), text = isEnabled ? p.inkFixed : p.onGround
        HStack(spacing: 14) {
            Text(title).font(SGFont.display(22)).textCase(.uppercase).tracking(22 * 0.04).lineLimit(1).minimumScaleFactor(0.7)
            Spacer(minLength: 0)
            Text(hint ?? "HOLD \(seconds.formatted(.number.precision(.fractionLength(0...1)))) S").sgMono(10)
            Rectangle().fill(isEnabled ? p.inkFixed : p.groundDim).frame(width: 8, height: 8)
        }
        .foregroundStyle(text)
        .padding(.horizontal, 22).frame(height: 60)
        .background {
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Rectangle().fill(isEnabled ? p.coral : p.ground3)
                    Rectangle().fill(p.coralDeep).frame(width: geo.size.width * fill)
                }
            }
            .clipShape(plate)
        }
        .contentShape(plate)
        .onLongPressGesture(minimumDuration: seconds, maximumDistance: 60) { stop(); SGHaptics.sealed(); action() } onPressingChanged: { down in down ? start() : stop() }
        .onDisappear { stop() }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(title))
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { action() }
    }
    private func start() {
        SGHaptics.key(); stop()
        let steps = reduceMotion ? 4 : Int(seconds * 60)
        filling = Task { @MainActor in
            let began = Date()
            for _ in 0..<steps {
                try? await Task.sleep(nanoseconds: UInt64(seconds / Double(steps) * 1_000_000_000))
                if Task.isCancelled { return }
                let f = min(1, Date().timeIntervalSince(began) / seconds)
                fill = CGFloat(reduceMotion ? (f * 4).rounded(.down) / 4 : f)
            }
        }
    }
    private func stop() { filling?.cancel(); filling = nil; fill = 0 }
}

private struct SGOverlayPreview: View {
    @State private var asking = false
    @State private var finding = false
    @State private var said = "Nothing chosen yet"
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            SGMenu("Relay 03 · Lyon", items: [.init("Trace route") { said = "Traced" }, .init("Drain relay") { asking = true }]).zIndex(1)
            Text(said).sgMono().foregroundStyle(SG.onGround)
            Button("Find") { finding = true }.buttonStyle(SGButtonStyle(.print))
            SGHoldKey("Engage") { said = "Engaged at \(SGClock.string())" }
            SGHoldKey("Best route", hint: "IN SERVICE") {}.disabled(true)
        }
        .padding(SG.gutter)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(StripeField())
        .sgDialog(isPresented: $asking, code: "AX·12", title: "Drain relay Lyon?", message: "Three routes move to Porto. You can put it back at any time.",
                  actions: [SGDialogAction("Keep it"), SGDialogAction("Drain Lyon") { said = "Lyon drained" }])
        .sgCommandPalette(isPresented: $finding, commands: [SGCommand("Relay fleet", group: "Go to", words: "nodes") { said = "Fleet" }, SGCommand("Drain a relay", group: "Commands") { asking = true }])
    }
}

#Preview("Overlays · dark") { SGOverlayPreview().preferredColorScheme(.dark).onAppear { SGFont.register() } }
#Preview("Overlays · light") { SGOverlayPreview().preferredColorScheme(.light).onAppear { SGFont.register() } }
