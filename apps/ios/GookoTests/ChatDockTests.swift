import SwiftUI
import Testing
import UIKit

@testable import Gooko

/// A chat's page and the system's keyboard, on a clock that the test steps by frames, or in real time (`watch`). SwiftUI takes its way from the
/// keyboard alone: a safe area that grows in an animation of ours it does not follow.
///
/// There is one keyboard for all windows of an app, and a page left in another test's window can take it out at the side for
/// as long as the app runs. So `scripts/ios-test.sh` runs these in an app of their own.
@MainActor
final class DockLab {
    /// One frame as it is on screen.
    struct Frame: Equatable {
        /// How far the keyboard is up.
        let keyboard: CGFloat
        /// The lower edge of the text field.
        let composer: CGFloat
        /// What the bar of a command shows, from its left to its lower edge; nil while there is none.
        let bar: CGPoint?
        /// The card of the composer.
        let card: CGRect
        /// The card of the messages that wait; nil while none do.
        let queue: CGRect?
        /// The lower edge of the last message.
        let end: CGFloat
        /// The messages.
        let messages: CGFloat
        /// The upper edge of the ground under the composer, which covers them.
        let ground: CGFloat
        /// The line of the answer that is `watched`.
        let answer: CGFloat?
    }

    private let suite = "gooko.tests.dock.\(UUID().uuidString)"
    let app: AppState
    let window: UIWindow
    private let page: UIViewController
    private let keyboard = UIView()
    private let field: UITextView
    private let list: UICollectionView
    private let history: ChatHistoryController
    private(set) var frames: [Frame] = []
    /// A row, and words in it.
    private var watched: (row: String, words: String)?
    private let isInRealTime: Bool

    var chat: ConversationViewModel { app.viewModel(for: "s-1") }

    init(
        jobs: Int, queue: Int = 0, size: UIContentSizeCategory = .large, isInRealTime: Bool = false
    ) async throws {
        self.isInRealTime = isInRealTime
        let defaults = try #require(UserDefaults(suiteName: suite))
        app = AppState(
            storage: InMemoryPairingStorage(pairing: nil), historyCache: HistoryCacheStore(databaseURL: nil),
            draftStore: ComposerDraftStore(defaults: defaults, cloudDebounceMs: 0))
        await app.handleTransportEvent(.statusChanged(.connected))
        app.conversations = [Self.conversation(jobs: jobs)]
        app.viewModel(for: "s-1").applySnapshot(ChatLab.snapshot("dock", LabFixture.conversation().history))
        Self.wait(queue, in: app.viewModel(for: "s-1"))
        let scene = try #require(UIApplication.shared.connectedScenes.first as? UIWindowScene)
        window = UIWindow(windowScene: scene)
        window.traitOverrides.preferredContentSizeCategory = size
        let root = UIViewController()
        page = UIHostingController(
            rootView: NavigationStack { [app] in
                ChatView(appState: app, conversationId: "s-1", place: .tasks, onFinished: {})
            })
        window.rootViewController = root
        window.makeKeyAndVisible()
        root.addChild(page)
        page.view.frame = root.view.bounds
        root.view.addSubview(page.view)
        page.didMove(toParent: root)
        keyboard.translatesAutoresizingMaskIntoConstraints = false
        root.view.addSubview(keyboard)
        root.view.keyboardLayoutGuide.usesBottomSafeArea = false
        NSLayoutConstraint.activate([
            keyboard.topAnchor.constraint(equalTo: root.view.keyboardLayoutGuide.topAnchor),
            keyboard.leadingAnchor.constraint(equalTo: root.view.keyboardLayoutGuide.leadingAnchor),
            keyboard.widthAnchor.constraint(equalToConstant: 1), keyboard.heightAnchor.constraint(equalToConstant: 1),
        ])
        let view = page.view!
        await waitUntil { Self.find(PasteableUITextView.self, in: view) != nil }
        field = try #require(Self.find(PasteableUITextView.self, in: view))
        list = try #require(Self.find(UICollectionView.self, in: view) { $0.collectionViewLayout is ChatListLayout })
        history = try #require(
            sequence(first: list as UIResponder, next: \.next).lazy
                .compactMap { $0 as? ChatHistoryController }.first)
        let (history, list) = (history, list)
        // In real time a keyboard without keys: it takes its room as the system's does, whose keys are drawn again for each
        // change to the text. On GitHub's Macs that held up the next frame, for up to a minute, and once its service ended
        // and it went away by itself.
        if isInRealTime { field.inputView = UIView(frame: CGRect(x: 0, y: 0, width: 0, height: 300)) }
        // The keyboard of the case before is gone.
        let keyboard = keyboard
        await waitUntil {
            !history.rows.isEmpty && list.contentOffset.y > 0 && keyboard.frame.minY >= root.view.bounds.height
        }
        await history.settled()
        if isInRealTime {
            await over(#_sourceLocation) { [self] in isSettled($0) }
            return
        }
        await settle()
        let layer = root.view.layer
        CATransaction.flush()
        layer.timeOffset = layer.convertTime(CACurrentMediaTime(), from: nil)
        layer.speed = 0
    }

    func close() {
        window.isHidden = true
        window.rootViewController = nil
        UserDefaults.standard.removePersistentDomain(forName: suite)
    }

    /// So many of the person's messages wait for the turn to end.
    func wait(_ count: Int) { Self.wait(count, in: chat) }

    func wait(_ messages: [QueuedMessage]) { chat.applyDock(frame: Dock(queue: messages)) }

    private static func wait(_ count: Int, in chat: ConversationViewModel) {
        chat.applyDock(
            frame: Dock(
                queue: (0..<count).map {
                    QueuedMessage(id: "q\($0)", mode: "follow_up", text: "And then number \($0)", ownWords: true)
                }))
    }

    private static func conversation(jobs: Int) -> ConversationInfo {
        var info = ConversationInfo(
            id: "s-1", kind: "session", title: "Trips", cwd: "/tmp", project: nil, branch: nil, origin: "user",
            setup: "ready", setupStage: nil, error: nil, running: false, createdAt: 0, extraDirs: [], workspaces: nil,
            model: nil, unread: false, unsentMessage: nil, updatedAt: 0, preview: nil, lastClientDeviceId: nil, pr: nil)
        info.runningJobs = jobs
        info.runningJob = jobs == 1 ? "Run the long test" : nil
        return info
    }

    private static func find<T: UIView>(_ type: T.Type, in view: UIView, where fits: (T) -> Bool = { _ in true }) -> T?
    {
        if let found = view as? T, fits(found) { return found }
        for part in view.subviews { if let found = find(type, in: part, where: fits) { return found } }
        return nil
    }

    /// SwiftUI's own animations run on the time of the Mac: they are over after this.
    private func settle() async {
        try? await Task.sleep(for: .milliseconds(600))
        page.view.layoutIfNeeded()
        CATransaction.flush()
    }

    /// On screen the keyboard is where it goes, and the bars are those there is reason for. The pill of a command is away
    /// while the keyboard is up.
    private func isSettled(_ frame: Frame) -> Bool {
        let jobs = app.conversations.first?.runningJobs ?? 0
        return (frame.keyboard > 100) == isUp && (frame.queue != nil) == !chat.queuedMessages.isEmpty
            && (frame.bar != nil) == (jobs > 0 && !isUp)
    }

    /// In real time: what changed shows (`isThere`), and nothing has moved for 30 frames since. Each frame on the way is
    /// looked at. No time says this: on a slow Mac the first frame after a change can come late, and only then do the
    /// animations begin.
    private func over(_ at: SourceLocation, _ isThere: (Frame) -> Bool) async {
        let end = ContinuousClock.now + .seconds(60)
        var still = 0
        while still < 30 {
            RunLoop.main.pass()
            try? await Task.sleep(for: .milliseconds(8))
            let (before, now) = (frames.last, frame())
            still = now == before && !history.scroll.isGliding && isThere(now) ? still + 1 : 0
            frames.append(now)
            if still < 30, ContinuousClock.now > end {
                Issue.record(
                    "It is \(isThere(now) ? "still moving" : "not there"): \(now), before \(String(describing: before)), \(scene)",
                    sourceLocation: at)
                return
            }
        }
    }

    private var isUp: Bool { keyboard.frame.minX == 0 && keyboard.frame.minY < window.bounds.height - 100 }

    /// Where the keyboard is and who has it, for a test that waits for it in vain.
    private var scene: String {
        func first(_ view: UIView) -> UIView? {
            view.isFirstResponder ? view : view.subviews.lazy.compactMap { first($0) }.first
        }
        let windows = (window.windowScene?.windows ?? []).map { it in
            let root = it.rootViewController.map { String("\(Swift.type(of: $0))".prefix(60)) } ?? "empty"
            let typesIn = first(it).map { ", first responder \(Swift.type(of: $0))" } ?? ""
            return (it === window ? "ours" : root) + (it.isHidden ? ", hidden" : "") + (it.isKeyWindow ? ", key" : "")
                + typesIn
        }
        return "keyboard at \(keyboard.frame.origin) in \(window.bounds.size), windows: \(windows)"
    }

    private var coordinator: PasteableComposerTextView.Coordinator? {
        field.delegate as? PasteableComposerTextView.Coordinator
    }

    /// The keyboard is on its way up or down when this returns, and the page knows. None of it is on screen before `pass`.
    /// `pageAsks`: not a finger on the field, but the page, as it does for a reply to a quote.
    func type(_ on: Bool, pageAsks: Bool = false) async {
        let isOnItsWay = { [self] in
            if on, !window.isKeyWindow { window.makeKey() }
            if pageAsks {
                if coordinator?.parent.isFocused != on { coordinator?.parent.isFocused = on }
            } else if on != field.isFirstResponder {
                _ = on ? field.becomeFirstResponder() : field.resignFirstResponder()
            }
            return field.isFirstResponder == on && isUp == on && coordinator?.parent.isFocused == on
        }
        // Without a pause: what SwiftUI animates is on its way by the time of the Mac.
        for _ in 0..<50 where !isOnItsWay() { await Task.yield() }
        let end = ContinuousClock.now + .seconds(20)
        while !isOnItsWay() {
            guard ContinuousClock.now < end else {
                Issue.record("The keyboard does not \(on ? "come up" : "go away"): \(scene)")
                return
            }
            try? await Task.sleep(for: .milliseconds(10))
        }
    }

    /// The keyboard is up, or away, and nothing moves.
    func rest(typing on: Bool, at: SourceLocation = #_sourceLocation) async {
        await type(on)
        if isInRealTime {
            await over(at) { [self] in isUp == on && isSettled($0) }
        } else {
            pass(40)
            await settle()
            pass(1)
        }
        if isUp != on { Issue.record("The keyboard does not stay \(on ? "up" : "away"): \(scene)") }
    }

    /// Nothing but time: what has just changed is laid out, and is over at the end.
    func goOn() async {
        for _ in 0..<20 {
            await Task.yield()
            pass(4)
            try? await Task.sleep(for: .milliseconds(30))
        }
    }

    func scroll(by dy: CGFloat) {
        history.scrollViewWillBeginDragging(list)
        list.contentOffset.y += dy
        history.scrollViewDidEndDragging(list, willDecelerate: false)
    }

    /// A turn that did some work and has written its answer, but is not done. It is the one that is watched.
    func work(_ turn: LabFixture.Turn) async {
        if case .text(let text, let id) = turn.answer.parts.first {
            let part = id ?? ""
            chat.tell(
                .at(.saying(part: part), id: turn.id, writes: [.said(text, part)]), Array(turn.entries.dropLast()))
        }
        // Of its last paragraph.
        watched = (turn.row, "补充说明 6")
        await history.settled()
        await settle()
        pass(60)
    }

    /// It is done: it folds, if its reader follows.
    func finish(_ turn: LabFixture.Turn) async {
        chat.tell(.at(.closing(answered: true), id: turn.id), [.assistant(turn.answer)])
        await history.settled()
    }

    func isFolded(_ turn: LabFixture.Turn) -> Bool {
        history.displayed[turn.row].map { layout in
            !layout.nodes.contains {
                if case .text(_, let text) = $0 { text.attributed.string.contains("我先看看相关代码") } else { false }
            }
        } ?? false
    }

    /// Words in the composer, and the finger on its arrow.
    func send(_ words: String) async throws {
        field.insertText(words)
        await settle()
        pass(1)
        record()
        try await ScreenReader(window).press(L10n.t("composer.sendA11y"))
    }

    func record() { frames = [frame()] }

    /// `count` frames go by, each looked at. SwiftUI gets a turn in each, as on a phone, and no other test does.
    func pass(_ count: Int) {
        for _ in 0..<count {
            CATransaction.flush()
            if !isInRealTime { window.rootViewController?.view.layer.timeOffset += 1.0 / 60 }
            RunLoop.main.run(mode: .default, before: .now)
            frames.append(frame())
        }
    }

    /// What changes now, as it is on screen until it is over: `isThere` tells its end from the first frame. In real time,
    /// which is the one of SwiftUI's animations.
    func watch(
        at: SourceLocation = #_sourceLocation, _ change: () -> Void,
        until isThere: (_ first: Frame, _ now: Frame) -> Bool
    ) async {
        let first = frame()
        frames = [first]
        change()
        await over(at) { isThere(first, $0) }
    }

    private func frame() -> Frame {
        func shown(_ view: UIView) -> CGRect {
            let (it, all) = (view.layer.presentation() ?? view.layer, window.layer.presentation() ?? window.layer)
            return it.convert(it.bounds, to: all)
        }
        // The spinner turns: where it stands is where its parent does.
        let bar = Self.find(RunningSpinnerView.self, in: page.view)?.superview
        // What is not as wide as the page around it is its card.
        let card = { [page] (part: UIView) in
            Array(sequence(first: part, next: \.superview).prefix { $0.bounds.width < page.view.bounds.width }).last
                ?? part
        }
        let composer = card(field)
        // The rows that wait scroll past a height: what they scroll in has no other name. What has faded is there for a while.
        let queue = Self.find(UIScrollView.self, in: page.view) { [list] in
            !$0.isDescendant(of: list) && !$0.isDescendant(of: composer)
                && sequence(first: $0 as UIView, next: \.superview)
                    .allSatisfy { ($0.layer.presentation() ?? $0.layer).opacity > 0.02 }
        }
        return Frame(
            keyboard: window.bounds.height - shown(keyboard).minY, composer: shown(field).maxY,
            bar: bar.map { CGPoint(x: shown($0).minX, y: shown($0).maxY) },
            card: shown(composer), queue: queue.map { shown(card($0)) },
            end: list.visibleCells.map { shown($0).maxY }.max() ?? 0,
            messages: -(list.layer.presentation() ?? list.layer).bounds.minY,
            ground: history.view.subviews.last { $0 is ChatEdgeBlurView }.map { shown($0).minY } ?? 0,
            answer: answer(shown))
    }

    private func answer(_ shown: (UIView) -> CGRect) -> CGFloat? {
        guard let watched, let index = history.rows.firstIndex(where: { $0.id == watched.row }),
            let cell = list.cellForItem(at: IndexPath(item: index, section: 0)),
            let layout = history.displayed[watched.row]
        else { return nil }
        for case .text(let place, let text) in layout.nodes where text.attributed.string.contains(watched.words) {
            return shown(cell).minY + place.minY
        }
        return nil
    }
}

@Suite("The composer, its bars and the messages go with the keyboard", .serialized)
@MainActor
struct ChatDockTests {
    /// The composer is in every frame where the keyboard takes it. The messages are as far from it as before, or on the way
    /// from there to where a bar that came or went puts them (`barPasses`: it went, and came back).
    private func expectTogether(
        _ lab: DockLab, _ what: String, barChanges: Bool, barPasses: Bool = false
    ) throws {
        let (first, last) = (try #require(lab.frames.first), try #require(lab.frames.last))
        let low = lab.frames.min { $0.keyboard < $1.keyboard } ?? first
        let high = lab.frames.max { $0.keyboard < $1.keyboard } ?? last
        try #require(high.keyboard - low.keyboard > 100, "\(what): the keyboard moves")
        let way = (low.composer - high.composer) / (high.keyboard - low.keyboard)
        #expect(way > 0.5, "\(what): the composer moves with it")
        let gap = first.composer - first.messages
        let end = last.composer - last.messages
        #expect(barChanges == (abs(end - gap) > 1), "\(what): the messages end \(end - gap)pt off")
        for (index, frame) in lab.frames.enumerated() {
            let place = low.composer - (frame.keyboard - low.keyboard) * way
            #expect(
                abs(frame.composer - place) <= 1,
                "\(what), frame \(index): the composer is \(frame.composer - place)pt off")
            // A bar that comes or goes takes it along in its own time.
            let ground = frame.composer - frame.ground
            let grounds = [first, last].map { $0.composer - $0.ground }
            #expect(
                ground >= (grounds.min() ?? 0) - (barPasses ? 46 : 0) - 1.5 && ground <= (grounds.max() ?? 0) + 1.5,
                "\(what), frame \(index): the ground is \(ground - grounds[0])pt off")
            let now = frame.composer - frame.messages
            #expect(
                now >= min(gap, end) - (barPasses ? 36 : 0) - 1.5 && now <= max(gap, end) + 1.5,
                "\(what), frame \(index): the messages are \(now - gap)pt off")
        }
    }

    /// From a bar to the composer it is the same way in every frame, also while it fades.
    private func expectBarStays(_ lab: DockLab, _ what: String) throws {
        let ways = lab.frames.compactMap { frame in frame.bar.map { frame.composer - $0.y } }
        #expect(ways.count > 3, "\(what): a bar shows")
        let most = (ways.max() ?? 0) - (ways.min() ?? 0)
        // It grows by a tenth as it fades in.
        #expect(most <= 2, "\(what): a bar moves by \(most)pt against the composer")
        let sides = lab.frames.compactMap { $0.bar?.x }
        let aside = (sides.max() ?? 0) - (sides.min() ?? 0)
        #expect(aside <= 10, "\(what): a bar moves \(aside)pt aside")
    }

    /// The card of what waits is as far over the composer in every frame, as high and as far from the side.
    private func expectQueueStays(_ lab: DockLab, _ what: String) throws {
        let first = try #require(lab.frames.first)
        let card = try #require(first.queue, "\(what): the queue shows")
        for (index, frame) in lab.frames.enumerated() {
            let now = try #require(frame.queue, "\(what), frame \(index): the queue shows")
            let off = (frame.composer - now.maxY) - (first.composer - card.maxY)
            #expect(abs(off) <= 1, "\(what), frame \(index): the queue is \(off)pt off the composer")
            #expect(
                abs(now.height - card.height) <= 0.5 && abs(now.minX - card.minX) <= 0.5,
                "\(what), frame \(index): the queue is \(now), was \(card)")
        }
    }

    @Test(
        "The keyboard comes up and goes down: nothing falls behind",
        arguments: [
            (0, 0, UIContentSizeCategory.large), (1, 0, .large), (1, 0, .accessibilityExtraExtraExtraLarge),
            (0, 1, .large), (1, 3, .large),
        ])
    func upAndDown(jobs: Int, queue: Int, size: UIContentSizeCategory) async throws {
        let lab = try await DockLab(jobs: jobs, queue: queue, size: size)
        defer { lab.close() }
        for up in [true, false] {
            await lab.rest(typing: !up)
            lab.record()
            await lab.type(up)
            lab.pass(30)
            try expectTogether(lab, up ? "up" : "down", barChanges: jobs > 0)
            if jobs > 0 { try expectBarStays(lab, up ? "up" : "down") }
            if queue > 0 { try expectQueueStays(lab, up ? "up" : "down") }
        }
    }

    @Test("Messages begin to wait and go: the composer stays, and the conversation moves once, one way, by as much")
    func queueChanges() async throws {
        let lab = try await DockLab(jobs: 1)
        defer { lab.close() }
        await lab.rest(typing: false)
        for (from, to) in [(0, 1), (1, 2), (2, 3), (3, 1), (1, 0)] {
            let what = "\(from) to \(to)"
            lab.record()
            lab.wait(to)
            await lab.goOn()
            let (first, last) = (try #require(lab.frames.first), try #require(lab.frames.last))
            let end = last.messages - first.messages
            // The pill stands on the card: it says by how much that takes more or less of the page.
            let bar = try #require(last.bar).y - #require(first.bar).y
            #expect(abs(end - bar) <= 1, "\(what): the messages move \(end)pt, the bars \(bar)pt")
            #expect(to > from ? end < -30 : end > 30, "\(what): the messages move \(end)pt")
            #expect((last.queue != nil) == (to > 0), "\(what): the card is there, or gone")
            var before = first
            for (index, frame) in lab.frames.enumerated() {
                #expect(abs(frame.composer - first.composer) <= 0.5, "\(what), frame \(index): the composer moves")
                let step = (frame.messages - before.messages) * (end > 0 ? 1 : -1)
                #expect(step >= -0.5, "\(what), frame \(index): the messages turn back by \(-step)pt")
                before = frame
            }
        }
    }

    enum Order: CaseIterable { case barFirst, together, keyboardFirst }

    @Test(
        "A line that says why nothing was sent goes as the keyboard comes up, and one comes as it goes down",
        arguments: Order.allCases)
    func barChangesWithTheKeyboard(_ order: Order) async throws {
        let lab = try await DockLab(jobs: 0)
        defer { lab.close() }
        lab.chat.sends.error = "No room"
        for up in [true, false] {
            await lab.rest(typing: !up)
            lab.record()
            if order != .keyboardFirst { lab.chat.sends.error = up ? nil : "No room" }
            if order == .barFirst { lab.pass(1) }
            await lab.type(up)
            if order == .keyboardFirst {
                lab.pass(1)
                lab.chat.sends.error = up ? nil : "No room"
            }
            lab.pass(30)
            try expectTogether(lab, "\(order), \(up ? "up" : "down")", barChanges: true)
        }
    }

    @Test("The keyboard turns back half way: the composer and the messages turn with it", arguments: [0, 1])
    func turnsBack(jobs: Int) async throws {
        let lab = try await DockLab(jobs: jobs)
        defer { lab.close() }
        await lab.rest(typing: false)
        lab.record()
        await lab.type(true)
        lab.pass(6)
        await lab.type(false)
        lab.pass(30)
        try expectTogether(lab, "up and back", barChanges: false, barPasses: jobs > 0)
        if jobs > 0 { try expectBarStays(lab, "up and back") }
    }

    // In the middle of an update of SwiftUI's, the keyboard had the page laid out without the animations of that update: the
    // composer began lower, by the height of the bar that went.
    @Test("The page asks for the keyboard itself, and sends it away: the composer goes from where it is")
    func pageAsks() async throws {
        let lab = try await DockLab(jobs: 1)
        defer { lab.close() }
        for up in [true, false] {
            await lab.rest(typing: !up)
            lab.record()
            await lab.type(up, pageAsks: true)
            lab.pass(30)
            try expectTogether(lab, "asked for, \(up ? "up" : "down")", barChanges: true)
            try expectBarStays(lab, "asked for, \(up ? "up" : "down")")
        }
    }

    // What moved the ground was whoever happened to call: laid out by the keyboard itself it went along, and by SwiftUI,
    // as when a message is sent, it was there in one frame. The messages still on their way showed under the composer.
    @Test(
        "A message is sent with the keyboard up: nothing shows under the composer on its way down",
        arguments: [0, -1500])
    func sends(readingAt dy: CGFloat) async throws {
        let lab = try await DockLab(jobs: 0)
        defer { lab.close() }
        await lab.rest(typing: true)
        if dy != 0 { lab.scroll(by: dy) }
        try await lab.send("And the other page?")
        lab.pass(40)
        let (first, last) = (try #require(lab.frames.first), try #require(lab.frames.last))
        #expect(last.composer - first.composer > 100, "the composer goes down")
        for (index, frame) in lab.frames.enumerated() {
            let below = (frame.ground - first.ground) - (frame.composer - first.composer)
            #expect(below <= 1.5, "frame \(index): the ground is \(below)pt further down than the composer")
        }
    }

    @Test("Reading further up, the page goes with the keyboard; a bar that goes meanwhile moves nothing")
    func whileReading() async throws {
        let lab = try await DockLab(jobs: 1)
        defer { lab.close() }
        lab.scroll(by: -1500)
        for up in [true, false] {
            await lab.rest(typing: !up)
            lab.record()
            await lab.type(up)
            lab.pass(30)
            try expectTogether(lab, "reading, \(up ? "up" : "down")", barChanges: false)
        }
    }

    @Test(
        "A turn is done and folds while the keyboard is on its way: its answer stays where it is over the composer",
        arguments: [true, false], [0, 1, 6, 12])
    func foldsOnTheWay(up: Bool, after frames: Int) async throws {
        let lab = try await DockLab(jobs: 0)
        defer { lab.close() }
        let turn = LabFixture.conversation().next
        await lab.work(turn)
        await lab.rest(typing: !up)
        #expect(!lab.isFolded(turn))
        lab.record()
        await lab.type(up)
        lab.pass(frames)
        await lab.finish(turn)
        lab.pass(40)
        #expect(lab.isFolded(turn))
        let first = try #require(lab.frames.first)
        let gap = first.composer - (try #require(first.answer))
        #expect(abs(first.keyboard - (try #require(lab.frames.last)).keyboard) > 100, "the keyboard moves")
        for (index, frame) in lab.frames.enumerated() {
            let off = frame.composer - (try #require(frame.answer, "frame \(index)")) - gap
            #expect(abs(off) <= 1.5, "frame \(index): the answer is \(off)pt off")
        }
    }

    @Test("A bar is as wide as the page, also over a composer that is not: a chat that is only read")
    func barOverNarrowComposer() async throws {
        let app = AppState(
            storage: InMemoryPairingStorage(pairing: nil), historyCache: HistoryCacheStore(databaseURL: nil))
        app.conversations = [
            ConversationInfo(
                id: "a-1", kind: "assistant", title: "Scout", cwd: "/tmp", project: nil, branch: nil, origin: "user",
                setup: "archived", setupStage: nil, error: nil, running: false, createdAt: 0, extraDirs: [],
                workspaces: nil, model: nil, unread: false, unsentMessage: nil, updatedAt: 0, preview: nil,
                lastClientDeviceId: nil, pr: nil)
        ]
        app.viewModel(for: "a-1").sends.error = "No room"
        let window = UIWindow(
            windowScene: try #require(UIApplication.shared.connectedScenes.first as? UIWindowScene))
        window.rootViewController = UIHostingController(
            rootView: NavigationStack {
                ChatView(appState: app, conversationId: "a-1", place: .assistants, onFinished: {})
            })
        window.makeKeyAndVisible()
        defer { window.isHidden = true }
        let reader = try ScreenReader(window)
        await waitUntil { reader.says(L10n.t("chat.removedAssistant")) && reader.button(L10n.t("common.close")) != nil }
        let close = try #require(reader.button(L10n.t("common.close"))).accessibilityFrame
        #expect(abs(window.bounds.maxX - close.maxX - PageMetrics.margin) <= 1, "its end is at \(close.maxX)")
    }
}
