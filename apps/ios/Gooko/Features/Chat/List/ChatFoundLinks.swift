import UIKit

/// Words of a message that lead somewhere though nobody made a link of them, as a phone number does. Web addresses are not
/// among them: where one ends is a matter of its characters (`applyBareURLs`).
struct ChatFoundLink: Equatable {
    /// In UTF-16.
    let range: NSRange
    let url: URL

    /// `isArriving`: the text goes on at its end. What is found there is no link until it is whole.
    static func find(in text: String, isArriving: Bool) -> [ChatFoundLink] {
        ChatPhoneNumbers.find(in: text, isArriving: isArriving)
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
