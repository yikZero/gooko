import UIKit

/// Words of a message that lead somewhere though nobody made a link of them, as a phone number or an address does. Web addresses are not
/// among them: where one ends is a matter of its characters (`applyBareURLs`).
struct ChatFoundLink: Equatable {
    /// In UTF-16.
    let range: NSRange
    let url: URL

    /// `isArriving`: the text goes on at its end. What is found there is no link until it is whole.
    static func find(in text: String, isArriving: Bool) -> [ChatFoundLink] {
        let found =
            ChatPhoneNumbers.find(in: text, isArriving: isArriving)
            + ChatStreetAddresses.find(in: text, isArriving: isArriving)
        return found.sorted { $0.range.location < $1.range.location }.reduce(into: []) { links, link in
            if let last = links.last, NSMaxRange(last.range) > link.range.location { return }
            links.append(link)
        }
    }
}

/// What the system found in a few words, so that it is asked once for the same: a reply that is being written is read
/// again with every few letters. An `NSCache` is safe on any thread.
final class ChatFoundCache<Value: Sendable>: @unchecked Sendable {
    private final class Box {
        let value: Value
        init(_ value: Value) { self.value = value }
    }

    private let known = NSCache<NSString, Box>()

    init() { known.countLimit = 512 }

    func value(for words: String, _ make: () -> Value) -> Value {
        if let box = known.object(forKey: words as NSString) { return box.value }
        let value = make()
        known.setObject(Box(value), forKey: words as NSString)
        return value
    }
}

extension ChatMarkdown {
    /// Blocks with what is found in them as links. Looked for in a whole text, not in each run of it: what comes before a
    /// bold number says that it is one, and what comes after it that it is whole.
    static func withFoundLinks(_ blocks: [ChatMarkdownBlock], style: Style, isArriving: Bool) -> [ChatMarkdownBlock] {
        // The pictures of a table come after it, also of one that is being written.
        let arriving = !isArriving ? nil : blocks.lastIndex { if case .imageStrip = $0 { false } else { true } }
        return blocks.enumerated().map { index, block in
            let isArriving = index == arriving
            switch block {
            case .text(let text):
                return .text(withFoundLinks(text, color: style.linkColor, isArriving: isArriving))
            case .table(let rows):
                let last = rows.last?.lastIndex { $0.length > 0 }
                return .table(
                    rows: rows.enumerated().map { row, cells in
                        cells.enumerated().map { column, cell in
                            withFoundLinks(
                                cell, color: style.linkColor,
                                isArriving: isArriving && row == rows.count - 1 && column == last)
                        }
                    })
            case .code, .rule, .image, .imageStrip: return block
            }
        }
    }

    /// A text whose links and code are in place, which stay as they are. `color`: nil in a bubble, where a link has the
    /// color of the text.
    static func withFoundLinks(
        _ text: NSAttributedString, color: CGColor?, isArriving: Bool = false
    ) -> NSAttributedString {
        let found = ChatFoundLink.find(in: text.string, isArriving: isArriving)
        guard !found.isEmpty else { return text }
        let out = NSMutableAttributedString(attributedString: text)
        for match in found {
            var fonts: [(font: UIFont, range: NSRange)] = []
            var isTaken = false
            text.enumerateAttributes(in: match.range) { attributes, range, _ in
                let font = attributes[.font] as? UIFont ?? ChatMetrics.body
                // Code, in a pill or too long for one, is what has a monospaced font.
                if attributes[.link] != nil || font.fontDescriptor.symbolicTraits.contains(.traitMonoSpace) {
                    isTaken = true
                }
                fonts.append((linkFont(font), range))
            }
            if isTaken { continue }
            out.addAttribute(.link, value: match.url, range: match.range)
            for (font, range) in fonts { out.addAttribute(.font, value: font, range: range) }
            guard let color else { continue }
            out.addAttributes(
                [.ctForegroundColor: color, .foregroundColor: UIColor(cgColor: color)], range: match.range)
        }
        return out
    }
}
