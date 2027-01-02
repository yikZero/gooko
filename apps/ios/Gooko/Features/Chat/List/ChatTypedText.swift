import UIKit

/// What a person typed, for their message bubble: shown as they wrote it, line breaks, indents, numbers and marks
/// included. Only code in backticks, a closed fenced block, a web address and a `[words](address)` link are told apart;
/// `@Name` is found in the text that is left (`ChatMention`). The desktop has the same rules (`typedText.ts`); both run
/// test/fixtures/typed-text.json.
enum ChatTypedText {
    enum Part: Equatable {
        case text(String)
        case code(String)
        /// A fenced block, without its fence lines and the empty lines around it.
        case block(String)
        case link(String, URL)
    }

    /// In turn: code on one line in as many backticks on either side, a link with words, a bare address.
    private static let inline = try! NSRegularExpression(
        pattern: #"(?<![`\\])(`+)(?!`)([^\n]*?[^`\n])\1(?!`)"#
            + #"|(?<![!\\])\[([^\[\]\n]+)\]\((https?://[^\s()<>]+(?:\([^\s()<>]*\)[^\s()<>]*)*)\)"#
            + "|" + ChatMarkdown.bareURLPattern, options: [.caseInsensitive])

    static func parts(_ source: String) -> [Part] {
        var parts: [Part] = []
        let lines = source.components(separatedBy: "\n")
        var prose: [String] = []
        var i = 0
        func isBlank(_ line: String) -> Bool { line.allSatisfy(\.isWhitespace) }
        while i < lines.count {
            let end = closingFence(lines, from: i)
            if let end, !lines[(i + 1)..<end].allSatisfy(isBlank) {
                while let last = prose.last, isBlank(last) { prose.removeLast() }
                if !prose.isEmpty { addInline(prose.joined(separator: "\n"), to: &parts) }
                prose = []
                parts.append(.block(lines[(i + 1)..<end].joined(separator: "\n")))
                i = end + 1
                while i < lines.count, isBlank(lines[i]) { i += 1 }
            } else {
                // An empty block keeps both its fence lines.
                prose += lines[i...(end ?? i)]
                i = (end ?? i) + 1
            }
        }
        if !prose.isEmpty { addInline(prose.joined(separator: "\n"), to: &parts) }
        return parts
    }

    /// The line that closes the fence on line `start`; none: it is still text.
    private static func closingFence(_ lines: [String], from start: Int) -> Int? {
        let body = lines[start].drop(while: \.isWhitespace)
        guard body.hasPrefix("```") || body.hasPrefix("~~~"), let open = MarkdownFences.next(nil, lines[start]) else {
            return nil
        }
        return lines.indices.dropFirst(start + 1).first { MarkdownFences.next(open, lines[$0]) == nil }
    }

    private static func addInline(_ text: String, to parts: inout [Part]) {
        let ns = text as NSString
        var last = 0
        func add(_ part: Part, _ range: NSRange) {
            if range.location > last {
                parts.append(.text(ns.substring(with: NSRange(location: last, length: range.location - last))))
            }
            parts.append(part)
            last = NSMaxRange(range)
        }
        for match in inline.matches(in: text, range: NSRange(location: 0, length: ns.length)) {
            if match.range(at: 2).location != NSNotFound {
                add(.code(unpadded(ns.substring(with: match.range(at: 2)))), match.range)
            } else if match.range(at: 3).location != NSNotFound {
                guard let url = address(ns.substring(with: match.range(at: 4))) else { continue }
                add(.link(ns.substring(with: match.range(at: 3)), url), match.range)
            } else {
                let written = ChatMarkdown.withoutProse(ns.substring(with: match.range))
                guard let url = address(written) else { continue }
                add(
                    .link(written, url), NSRange(location: match.range.location, length: (written as NSString).length))
            }
        }
        if last < ns.length { parts.append(.text(ns.substring(from: last))) }
    }

    /// A web address leads to a host: `https://` alone is text.
    private static func address(_ written: String) -> URL? {
        guard let url = URL(string: written), url.host()?.isEmpty == false else { return nil }
        return url
    }

    /// One space at either end only sets the code off from its backticks (`` ` ``).
    private static func unpadded(_ code: String) -> String {
        guard code.count > 2, code.hasPrefix(" "), code.hasSuffix(" "), !code.allSatisfy(\.isWhitespace) else {
            return code
        }
        return String(code.dropFirst().dropLast())
    }
}

extension ChatPalette {
    /// On a message bubble, which has a color of its own: links and code in the ink its text is written in. Code stands on
    /// more of it in the person's bubble, which is dark; in an assistant's on as little as in a reply.
    func onBubble(ink: CGColor, own: Bool) -> ChatPalette {
        var palette = self
        palette.link = ink
        palette.pillFill = ink.copy(alpha: ink.alpha * (own ? 0.14 : isDark ? 0.09 : 0.06)) ?? ink
        palette.pillStroke = CGColor(gray: 0, alpha: 0)
        return palette
    }
}

extension ChatMarkdown {
    /// The text of a message bubble (`ChatTypedText`) in one color: links and mentions are told by their weight, without
    /// a mark or an avatar. The desktop's `BubbleText`.
    static func typed(_ text: String, style: Style) -> NSAttributedString {
        let out = NSMutableAttributedString()
        let base = written(" ", style: style).attributes(at: 0, effectiveRange: nil)
        let parts = ChatTypedText.parts(text)
        for (index, part) in parts.enumerated() {
            var block: NSAttributedString?
            switch part {
            case .text(let text):
                let piece = NSMutableAttributedString(string: text, attributes: base)
                ChatMention.apply(to: piece, targets: style.mentions, bare: true)
                out.append(piece)
            case .link(let words, let url):
                let link = base.merging([.link: url, .font: linkFont(style.baseFont)]) { $1 }
                out.append(NSAttributedString(string: words, attributes: link))
            case .code(let code):
                let mono = style.palette.typography.mono
                out.append(
                    code.count <= ChatMetrics.pillMaxCharacters
                        ? pill(code, font: mono, attributes: base)
                        : NSAttributedString(string: code, attributes: base.merging([.font: mono]) { $1 }))
            case .block(let code): block = codeBlock(code, number: index, style: style)
            }
            if let block { out.append(block) }
            // A block and what is beside it are on lines of their own: the break ends the paragraph before it.
            guard index + 1 < parts.count else { break }
            if let block {
                let last = block.attributes(at: block.length - 1, effectiveRange: nil)
                out.append(NSAttributedString(string: "\n", attributes: last))
            } else if case .block = parts[index + 1] {
                out.append(NSAttributedString(string: "\n", attributes: base))
            }
        }
        return withFoundLinks(out, color: nil)
    }

    private static func written(_ text: String, style: Style) -> NSAttributedString {
        let font = style.baseFont
        return label(text, font: font, color: style.textColor, lineSpacing: ChatMetrics.lineSpacing(for: font))
    }

    /// Lines of code on a shade of their own (`gookoCodeBlock`), wrapped: a bubble is narrow, and what was pasted into
    /// it is to be read.
    private static func codeBlock(_ code: String, number: Int, style: Style) -> NSAttributedString {
        let out = NSMutableAttributedString(
            attributedString: label(
                code, font: style.palette.typography.codeBlock, color: style.textColor, lineSpacing: 3))
        out.addAttribute(.gookoCodeBlock, value: number, range: NSRange(location: 0, length: out.length))
        let inset = ChatTextLayout.codeInset
        let ns = code as NSString
        var at = 0
        while at < ns.length {
            let line = ns.paragraphRange(for: NSRange(location: at, length: 0))
            let paragraph = NSMutableParagraphStyle()
            paragraph.lineSpacing = 3
            paragraph.lineBreakMode = .byWordWrapping
            paragraph.firstLineHeadIndent = inset.width
            paragraph.headIndent = inset.width
            paragraph.tailIndent = -inset.width
            let gap = ChatMetrics.paragraphSpacing(for: style.baseFont) + inset.height
            if line.location == 0 { paragraph.paragraphSpacingBefore = gap }
            if NSMaxRange(line) == ns.length { paragraph.paragraphSpacing = gap }
            out.addAttribute(.paragraphStyle, value: paragraph, range: line)
            at = NSMaxRange(line)
        }
        return out
    }
}
