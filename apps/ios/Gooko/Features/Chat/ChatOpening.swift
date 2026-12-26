import SwiftUI
import UIKit

/// The chat one switched from in another's bar, as it looked: it stays over the new one until that has its messages,
/// then fades. Without it the screen is empty for a moment, composer and all.
@MainActor
final class ChatSwitchCover {
    let target: String
    /// Let go once it has faded: the new chat keeps this for as long as it is open.
    fileprivate var picture: UIView?

    init?(to target: String) {
        let window = UIViewController.topMost?.view.window
        guard let page = window?.rootViewController.flatMap(Self.shownPage), page.viewIfLoaded?.window != nil,
            let picture = page.view.snapshotView(afterScreenUpdates: false)
        else { return nil }
        self.target = target
        self.picture = picture
    }

    /// The page on top of the stack on screen, without the bars.
    private static func shownPage(in controller: UIViewController) -> UIViewController? {
        if let stack = controller as? UINavigationController { return stack.topViewController }
        if let tabs = controller as? UITabBarController { return tabs.selectedViewController.flatMap(shownPage) }
        return controller.children.lazy.filter { $0.viewIfLoaded?.window != nil }.compactMap(shownPage).first
    }
}

/// Nothing moves: the old chat fades out over the new one, once that has something to show or takes too long.
struct ChatSwitchFade: ViewModifier {
    static let longest: Duration = .milliseconds(350)

    private let cover: ChatSwitchCover?
    private let isReady: Bool
    @State private var picture: UIView?

    init(from cover: ChatSwitchCover?, isReady: Bool) {
        self.cover = cover
        self.isReady = isReady
        _picture = State(initialValue: cover?.picture)
    }

    func body(content: Content) -> some View {
        content
            .overlay {
                if let picture {
                    SnapshotView(picture: picture)
                        .ignoresSafeArea()
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                        .transition(.opacity)
                }
            }
            .onChange(of: isReady) { fade() }
            .task {
                guard !isReady else { return fade() }
                try? await Task.sleep(for: Self.longest)
                fade()
            }
    }

    private func fade() {
        guard picture != nil else { return }
        cover?.picture = nil
        withAnimation(.easeOut(duration: 0.18)) { picture = nil }
    }
}

private struct SnapshotView: UIViewRepresentable {
    let picture: UIView

    func makeUIView(context _: Context) -> UIView { picture }
    func updateUIView(_: UIView, context _: Context) {}
}

/// Covers a chat until its messages are on screen, not just loaded, then fades: they never pop in. The skeleton joins it
/// when that takes a while; sooner it would only flicker.
struct ChatOpeningCover: View {
    let isReady: Bool
    /// Ready this soon, it goes at once: from memory there is no fade under the push, and a chat switched to is still
    /// under the one before it.
    let grace: Duration
    @State private var isOpen = false
    @State private var isSlow = false
    @State private var began = ContinuousClock.now

    var body: some View {
        ZStack {
            if !isOpen {
                Color(uiColor: ChatPalette.canvasBackground)
                    .ignoresSafeArea()
                    .overlay { if isSlow { ChatLoadingSkeletonView().transition(.opacity) } }
                    .transition(.opacity)
            }
        }
        .allowsHitTesting(false)
        .onChange(of: isReady, initial: true) {
            guard isReady, !isOpen else { return }
            withAnimation(ContinuousClock.now - began < grace ? nil : .easeOut(duration: 0.18)) { isOpen = true }
        }
        .task {
            try? await Task.sleep(for: .milliseconds(300))
            withAnimation(.easeOut(duration: 0.18)) { isSlow = true }
        }
    }
}
