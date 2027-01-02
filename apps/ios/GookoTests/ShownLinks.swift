import Testing
import UIKit

@testable import Gooko

/// What is a link in a message as the chat draws it, each as `words>address`.
@MainActor
struct ShownLinks {
    let palette = ChatPalette.resolve(UITraitCollection(userInterfaceStyle: .light))

    private func style(streaming: Bool = false) -> ChatMarkdown.Style {
        var style = ChatMarkdown.Style(
            textColor: palette.label, secondaryColor: palette.muted, linkColor: palette.link, palette: palette)
        style.streaming = streaming
        return style
    }

    func inReply(_ markdown: String) -> [String] { links(texts(markdown)) }
    func inBubble(_ text: String) -> [String] { links([ChatMarkdown.typed(text, style: style())]) }

    func texts(_ markdown: String, streaming: Bool = false) -> [NSAttributedString] {
        ChatMarkdown.blocks(markdown, style: style(streaming: streaming)).flatMap { block -> [NSAttributedString] in
            switch block {
            case .text(let text): return [text]
            case .table(let rows): return rows.flatMap { $0 }
            default: return []
            }
        }
    }

    func links(_ texts: [NSAttributedString]) -> [String] {
        texts.flatMap { text in
            var out: [String] = []
            text.enumerateAttribute(.link, in: NSRange(location: 0, length: text.length)) { value, range, _ in
                guard let url = value as? URL else { return }
                out.append("\((text.string as NSString).substring(with: range))>\(url.absoluteString)")
            }
            return out
        }
    }

    /// A reply as it is written, letter by letter: what has become a link stays one, and ends as the message shows it.
    /// `mayGrow`: a phone number gets its extension later.
    func checkArriving(_ reply: String, mayGrow: Bool) {
        func isStill(_ now: String, _ link: String) -> Bool {
            mayGrow ? now.hasPrefix(link.prefix { $0 != ">" }) : now == link
        }
        var shown: [String] = []
        var soFar = ""
        for character in reply {
            soFar.append(character)
            let now = links(texts(soFar, streaming: true))
            for (index, link) in shown.enumerated() {
                #expect(
                    now.count > index && isStill(now[index], link), "\(link) is gone at \(soFar.debugDescription)")
            }
            shown = now
        }
        let whole = links(texts(reply))
        #expect(whole.count >= shown.count)
        #expect(zip(whole, shown).allSatisfy(isStill))
    }
}
