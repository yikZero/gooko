import CoreText
import UIKit

/// Sizes shared by the chat list's layout and cells (one place, so layout math and drawing agree).
enum ChatMetrics {
    static let sideInset = PageMetrics.margin
    static let headingLineSpacing: CGFloat = 3
    static let quoteIndent: CGFloat = 14
    /// Where the marker of a list begins, from the words around the list.
    static let listMarkerInset: CGFloat = 4
    static let bubbleRadius = Radius.large
    static let userLeadingInset: CGFloat = 56
    static let userBubblePadding = UIEdgeInsets(top: 10, left: 16, bottom: 10, right: 16)
    static let collapsedUserLines = 10
    static let pillMaxCharacters = 32

    static let body = ChatTypography.default.body
    static let mono = ChatTypography.default.mono
    static let footnote = ChatTypography.default.footnote
    static let footnoteMedium = ChatTypography.default.footnoteMedium

    // Prose rhythm, scaled with the font so every Dynamic Type size keeps the same proportions. Lines sit about 1.5×
    // the type size apart (17 pt type, 25 pt lines): Latin reads well from 1.5×, Chinese wants a line gap of half to a
    // whole character (1.5–2×, W3C clreq), and a phone column is narrow enough not to need more. A paragraph adds 0.5×
    // on top, a list item 0.4×, a heading 1.25×.

    /// Space added between the lines of one paragraph.
    static func lineSpacing(for font: UIFont) -> CGFloat {
        max(2, (font.pointSize * 1.5 - font.lineHeight).rounded())
    }

    static func paragraphSpacing(for font: UIFont) -> CGFloat { (font.pointSize * 0.5).rounded() }
    static func listItemSpacing(for font: UIFont) -> CGFloat { (font.pointSize * 0.4).rounded() }
    /// From a list's edge to its words: 1.4× the type size, as on the desktop, and more for a list whose numbers are wider.
    /// `digits`: of its largest number, 0 for bullets.
    static func listIndent(for font: UIFont, digits: Int = 0) -> CGFloat {
        let usual = (font.pointSize * 1.4).rounded()
        guard digits > 1 else { return usual }
        let marker = NSAttributedString(string: String(repeating: "8", count: digits) + ".", attributes: [.font: font])
        // Core Text: this runs on the layout queue.
        let width = CTLineGetTypographicBounds(CTLineCreateWithAttributedString(marker), nil, nil, nil)
        return max(usual, (listMarkerInset + CGFloat(width) + font.pointSize * 0.3).rounded(.up))
    }
    static func headingSpacing(for font: UIFont) -> CGFloat { (font.pointSize * 1.25).rounded() }

    /// Between two blocks laid out on their own (top-level chunks, code, tables): what two paragraphs in one text
    /// block get, so a message reads the same however it was cut.
    static func blockGap(for font: UIFont) -> CGFloat { lineSpacing(for: font) + paragraphSpacing(for: font) }
    /// Above a heading laid out on its own.
    static func headingGap(for font: UIFont) -> CGFloat { lineSpacing(for: font) + headingSpacing(for: font) }
    /// Below a heading laid out on its own: tighter than above, so it reads with the text it names.
    static func afterHeadingGap(for font: UIFont) -> CGFloat { headingLineSpacing + paragraphSpacing(for: font) }
}

/// One block of a rendered Markdown message.
enum ChatMarkdownBlock: @unchecked Sendable {
    /// Flowing text: paragraphs, headings, lists and quotes, one attributed string.
    case text(NSAttributedString)
    case code(language: String?, code: String)
    /// Rows of cells; the first row is the header.
    case table(rows: [[NSAttributedString]])
    case rule
    case image(alt: String, source: String)
    /// Images collected from table cells, rendered as a horizontal strip below the table.
    case imageStrip([(alt: String, source: String)])
}

/// Markdown to blocks of attributed text, using Foundation's Markdown parser (CommonMark + GFM tables), with Gooko's
/// chat styling. Pure and thread-safe: runs on the layout queue.
enum ChatMarkdown {
    struct Style {
        var textColor: CGColor
        var secondaryColor: CGColor
        var linkColor: CGColor
        var palette: ChatPalette
        var baseFont: UIFont = ChatMetrics.body
        /// Assistants whose `@Name` shows as a chip.
        var mentions: [MentionTarget] = []
        /// Content-addressed files projected for this message, keyed by `file.id`.
        var files: [String: FileObject] = [:]
        /// The tasks a link may name, by id, and whether the server has gone through the links of this text (ChatTaskLinks).
        var tasks: [String: TaskRef] = [:]
        var linksChecked = true
        /// The text is still arriving: its unfinished end is closed (`ChatStreamingTail`), and a mention at its very end
        /// waits for the name to finish.
        var streaming = false
    }

    static func blocks(_ markdown: String, style: Style) -> [ChatMarkdownBlock] {
        var out: [ChatMarkdownBlock] = []
        // Still arriving: the unfinished end shows the way it is heading, and a mention at the very end waits for its name.
        let markdown =
            style.streaming
            ? MentionMatcher.holdStreamingTail(ChatStreamingTail.repair(markdown), targets: style.mentions) : markdown
        for part in MarkdownImageSplitter.split(TaskRef.link(markdown, style: style)) {
            switch part {
            case .image(_, let alt, let source):
                out.append(.image(alt: alt, source: source))
            case .text(_, let text):
                out.append(contentsOf: textBlocks(text, style: style))
            }
        }
        // After a line break nothing is added to the words before it, also where the start of the next line still waits.
        return withFoundLinks(out, style: style, isArriving: style.streaming && !markdown.hasSuffix("\n"))
    }

    /// Models write `<br>` for a line break, usually in a table cell (where a newline would end the row), sometimes as
    /// a stray line of its own. CommonMark keeps it as raw HTML, which this app never renders, so it showed as text.
    /// A line holding only `<br>` is dropped here (outside code); inline ones become line breaks in `inline`.
    private static let breakLine = try! NSRegularExpression(
        pattern: #"^[ \t]*<br\s*/?>[ \t]*$"#, options: [.caseInsensitive])
    private static let breakTag = try! NSRegularExpression(pattern: #"<br\s*/?>"#, options: [.caseInsensitive])

    private static func dropBreakLines(_ markdown: String) -> String {
        guard markdown.range(of: "<br", options: .caseInsensitive) != nil else { return markdown }
        var fences = MarkdownFences()
        var out: [Substring] = []
        for line in markdown.split(separator: "\n", omittingEmptySubsequences: false) {
            if fences.isCode(line) {
                out.append(line)
                continue
            }
            let text = String(line)
            if breakLine.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)) == nil {
                out.append(line)
            }
        }
        return out.joined(separator: "\n")
    }

    /// A code span (any run of backticks, closed by the same run) or a `<br>` tag, for one left-to-right pass.
    private static let spanOrBreak = try! NSRegularExpression(
        pattern: #"(`+)[\s\S]*?\1|<br\s*/?>"#, options: [.caseInsensitive])

    /// Text for the clipboard and the selection sheet: `<br>` as a newline, lines of only `<br>` removed, code spans
    /// and fenced blocks as written.
    static func copyable(_ markdown: String) -> String {
        guard markdown.range(of: "<br", options: .caseInsensitive) != nil else { return markdown }
        var out: [String] = []
        var fences = MarkdownFences()
        for line in dropBreakLines(markdown).split(separator: "\n", omittingEmptySubsequences: false) {
            let text = String(line)
            if fences.isCode(text) {
                out.append(text)
                continue
            }
            var result = ""
            var last = text.startIndex
            for match in spanOrBreak.matches(in: text, range: NSRange(text.startIndex..., in: text)) {
                guard let range = Range(match.range, in: text) else { continue }
                result += text[last..<range.lowerBound]
                result += text[range].hasPrefix("`") ? String(text[range]) : "\n"
                last = range.upperBound
            }
            result += text[last...]
            out.append(result)
        }
        return out.joined(separator: "\n").trimmingCharacters(in: .newlines)
    }

    /// Models often put a numbered list right under a line of text with no blank line between, and keep counting from
    /// an earlier list (`**第二档**` then `5. …`). CommonMark lets only a list starting at 1 interrupt a paragraph, so
    /// `5. …` joined the line above as plain text. A blank line before it makes it the list the model meant. Only under
    /// a top-level line of text: list items, indented lines, tables, quotes, headings and code are left as written.
    /// Same rule as the desktop's `separateNumberedLists`.
    private static let numberedItem = try! NSRegularExpression(pattern: #"^ {0,3}(\d{1,9})[.)][ \t]+\S"#)
    private static let notText = try! NSRegularExpression(pattern: #"^(\s|[-*+][ \t]|\d{1,9}[.)](\s|$)|[|>#])"#)

    static func separateNumberedLists(_ markdown: String) -> String {
        guard markdown.range(of: #"\n {0,3}\d{1,9}[.)][ \t]"#, options: .regularExpression) != nil else {
            return markdown
        }
        let lines = markdown.split(separator: "\n", omittingEmptySubsequences: false).map(String.init)
        var out: [String] = []
        var open: String?
        for (i, line) in lines.enumerated() {
            let inside = open != nil
            open = MarkdownFences.next(open, line)
            // An item may begin with a fence on its own line (`5. ```sh`).
            if !inside, i > 0,
                let match = numberedItem.firstMatch(in: line, range: NSRange(line.startIndex..., in: line)),
                let range = Range(match.range(at: 1), in: line), Int(line[range]) != 1
            {
                let prev = lines[i - 1]
                let isText =
                    !prev.trimmingCharacters(in: .whitespaces).isEmpty
                    && notText.firstMatch(in: prev, range: NSRange(prev.startIndex..., in: prev)) == nil
                if isText { out.append("") }
            }
            out.append(line)
        }
        return out.joined(separator: "\n")
    }

    private static func textBlocks(_ source: String, style: Style) -> [ChatMarkdownBlock] {
        let markdown = dropBreakLines(separateNumberedLists(source))
        let options = AttributedString.MarkdownParsingOptions(
            allowsExtendedAttributes: false,
            interpretedSyntax: .full,
            failurePolicy: .returnPartiallyParsedIfPossible
        )
        let prepared = cjkFriendlyEmphasis(markdown)
        guard var parsed = try? AttributedString(markdown: prepared, options: options) else {
            let lineSpacing = ChatMetrics.lineSpacing(for: style.baseFont)
            return [.text(label(markdown, font: style.baseFont, color: style.textColor, lineSpacing: lineSpacing))]
        }
        if prepared != markdown { parsed = removingCJKSentinels(parsed) }

        var blocks: [ChatMarkdownBlock] = []
        var text = NSMutableAttributedString()
        var lastBlockIdentity: Int?
        var lastLink: URL?
        var listItemsSeen = Set<Int>()
        var table:
            (
                identity: Int, rows: [Int: [Int: (text: NSMutableAttributedString, lastLink: URL?)]],
                images: [(alt: String, source: String)]
            )?
        var lastTableImage: (row: Int, col: Int, source: String)?
        var code: (identity: Int, language: String?, text: String)?
        var current: (style: NSParagraphStyle, quoteDepth: Int, heading: Int, listDepth: Int) = (
            paragraphStyle(base: style.baseFont, heading: 0, quoteDepth: 0, isFirst: true), 0, 0, 0
        )

        func flushText() {
            if text.length > 0 {
                blocks.append(.text(text))
                text = NSMutableAttributedString()
            }
            lastBlockIdentity = nil
            lastLink = nil
        }
        func flushTable() {
            guard let current = table else { return }
            let rows = current.rows.keys.sorted().map { row in
                let cells = current.rows[row] ?? [:]
                let count = (cells.keys.max() ?? -1) + 1
                return (0..<count).map { cells[$0]?.text ?? NSMutableAttributedString() } as [NSAttributedString]
            }
            blocks.append(.table(rows: rows))
            if !current.images.isEmpty {
                blocks.append(.imageStrip(current.images))
            }
            table = nil
            lastTableImage = nil
        }
        func flushCode() {
            guard let current = code else { return }
            var body = current.text
            while body.hasSuffix("\n") { body.removeLast() }
            blocks.append(.code(language: current.language, code: body))
            code = nil
        }

        // One edge for all the words of a list, so its largest number decides.
        var digits: [Int: Int] = [:]
        for run in parsed.runs {
            for (_, ordinal, list, ordered) in listItems(run.presentationIntent?.components ?? []) where ordered {
                digits[list] = max(digits[list] ?? 0, String(ordinal).count)
            }
        }

        for run in parsed.runs {
            let components = run.presentationIntent?.components ?? []
            let content = String(parsed[run.range].characters)

            // Code block
            if let codeComponent = components.first(where: {
                if case .codeBlock = $0.kind { return true } else { return false }
            }) {
                if case .codeBlock(let hint) = codeComponent.kind {
                    if code?.identity != codeComponent.identity {
                        flushText(); flushTable(); flushCode()
                        code = (codeComponent.identity, hint, "")
                    }
                    code?.text += content
                }
                continue
            }
            flushCode()

            // Table
            if let tableComponent = components.first(where: {
                if case .table = $0.kind { return true } else { return false }
            }) {
                if table?.identity != tableComponent.identity {
                    flushText(); flushTable()
                    table = (tableComponent.identity, [:], [])
                }
                var row = 0
                var column = 0
                for component in components {
                    switch component.kind {
                    case .tableHeaderRow: row = -1
                    case .tableRow(let index): row = index
                    case .tableCell(let index): column = index
                    default: break
                    }
                }
                if let imgURL = run.imageURL {
                    let src = imgURL.absoluteString
                    if let prev = lastTableImage, prev.row == row, prev.col == column, prev.source == src,
                        let lastIdx = table?.images.indices.last
                    {
                        table?.images[lastIdx].alt += content
                    } else {
                        table?.images.append((alt: content, source: src))
                        lastTableImage = (row, column, src)
                    }
                } else {
                    lastTableImage = nil
                }
                var cell = table!.rows[row]?[column] ?? (text: NSMutableAttributedString(), lastLink: nil)
                let piece = inline(
                    run, content: content, style: style, isHeader: row == -1, inTable: true,
                    previousLink: &cell.lastLink)
                piece.addAttribute(
                    .paragraphStyle, value: tableParagraphStyle(), range: NSRange(location: 0, length: piece.length))
                appendInline(piece, to: cell.text)
                table!.rows[row, default: [:]][column] = cell
                continue
            }
            flushTable()

            if components.contains(where: { if case .thematicBreak = $0.kind { return true } else { return false } }) {
                flushText()
                blocks.append(.rule)
                continue
            }

            // An image inside prose shows as an image block between the text around it (CommonMark allows images
            // anywhere; the old renderer drew them inline, and the turn hides tool images it expects shown here).
            if let url = run.imageURL {
                flushText()
                // As parsed (still percent-encoded): remote URLs load as given; host lookups try the decoded form too.
                blocks.append(.image(alt: content, source: url.absoluteString))
                continue
            }

            // Flowing text: the innermost component identifies the paragraph (components run innermost first).
            let identity = components.first?.identity ?? -1
            if identity != lastBlockIdentity {
                if text.length > 0 {
                    text.append(NSAttributedString(string: "\n", attributes: [.font: style.baseFont]))
                }
                lastBlockIdentity = identity
                lastLink = nil
                var quoteDepth = 0
                var heading = 0
                for component in components {
                    switch component.kind {
                    case .header(let level): heading = level
                    case .blockQuote: quoteDepth += 1
                    default: break
                    }
                }
                let items = listItems(components)
                let listDepth = items.count
                let opensItem = items.first.map { !listItemsSeen.contains($0.identity) } ?? false
                let paragraph = paragraphStyle(
                    base: style.baseFont, heading: heading, quoteDepth: quoteDepth,
                    listIndents: items.map {
                        ChatMetrics.listIndent(for: style.baseFont, digits: $0.ordered ? digits[$0.list] ?? 0 : 0)
                    },
                    marked: opensItem, isFirst: text.length == 0)
                if opensItem, let item = items.first {
                    listItemsSeen.insert(item.identity)
                    let bullet = item.ordered ? "\(item.ordinal)." : ["•", "◦", "▪︎"][min(listDepth - 1, 2)]
                    var bulletAttrs: [NSAttributedString.Key: Any] = [
                        .font: style.baseFont,
                        .ctForegroundColor: style.secondaryColor,
                        .foregroundColor: UIColor(cgColor: style.secondaryColor),
                        .paragraphStyle: paragraph,
                        .gookoList: listDepth,
                        .gookoListMarker: true,
                    ]
                    if quoteDepth > 0 { bulletAttrs[.gookoQuote] = quoteDepth }
                    text.append(NSAttributedString(string: "\(bullet)\t", attributes: bulletAttrs))
                }
                current = (paragraph, quoteDepth, heading, listDepth)
            }
            // The newline after a `<br>` adds nothing to it.
            if run.inlinePresentationIntent?.contains(.softBreak) == true, text.mutableString.hasSuffix("\u{2028}") {
                continue
            }
            let piece = inline(
                run, content: content, style: style, heading: current.heading, quoteDepth: current.quoteDepth,
                previousLink: &lastLink)
            let whole = NSRange(location: 0, length: piece.length)
            piece.addAttribute(.paragraphStyle, value: current.style, range: whole)
            if current.listDepth > 0 { piece.addAttribute(.gookoList, value: current.listDepth, range: whole) }
            appendInline(piece, to: text)
        }
        flushCode()
        flushTable()
        flushText()
        return blocks
    }

    private static func tableParagraphStyle() -> NSParagraphStyle {
        let style = NSMutableParagraphStyle()
        style.lineSpacing = 5
        style.lineBreakMode = .byWordWrapping
        return style
    }

    /// The list items a run is in, the innermost first, each with the list it is of.
    private static func listItems(_ components: [PresentationIntent.IntentType])
        -> [(identity: Int, ordinal: Int, list: Int, ordered: Bool)]
    {
        components.enumerated().compactMap { index, component in
            guard case .listItem(let ordinal) = component.kind else { return nil }
            for outer in components[(index + 1)...] {
                if case .orderedList = outer.kind { return (component.identity, ordinal, outer.identity, true) }
                if case .unorderedList = outer.kind { return (component.identity, ordinal, outer.identity, false) }
            }
            return (component.identity, ordinal, -1, false)
        }
    }

    private static func paragraphStyle(
        base: UIFont, heading: Int, quoteDepth: Int, listIndents: [CGFloat] = [], marked: Bool = false, isFirst: Bool
    ) -> NSParagraphStyle {
        let style = NSMutableParagraphStyle()
        style.lineSpacing = heading > 0 ? ChatMetrics.headingLineSpacing : ChatMetrics.lineSpacing(for: base)
        style.paragraphSpacingBefore =
            isFirst
            ? 0
            : heading > 0
                ? ChatMetrics.headingSpacing(for: base)
                : !listIndents.isEmpty
                    ? ChatMetrics.listItemSpacing(for: base) : ChatMetrics.paragraphSpacing(for: base)
        let indent = CGFloat(quoteDepth) * ChatMetrics.quoteIndent + listIndents.reduce(0, +)
        style.headIndent = indent
        style.firstLineHeadIndent = indent
        if marked, let own = listIndents.first {
            style.firstLineHeadIndent = indent - own + ChatMetrics.listMarkerInset
            style.tabStops = [NSTextTab(textAlignment: .left, location: indent)]
            style.defaultTabInterval = own
        }
        style.lineBreakMode = .byWordWrapping
        return style
    }

    /// Smaller than a message.
    private static func isCompact(_ base: UIFont, _ typography: ChatTypography) -> Bool {
        base.pointSize < typography.body.pointSize - 0.5
    }

    private static func headingFont(_ level: Int, base: UIFont, typography: ChatTypography) -> UIFont {
        // In smaller text (between the steps of a turn, an opened notice) headings step down, never below that text.
        if isCompact(base, typography) {
            let small = level > 2 && base.pointSize < typography.secondary.pointSize - 0.5
            return small ? typography.footnoteSemibold : typography.secondarySemibold
        }
        switch min(max(level, 1), 6) {
        case 1: return typography.heading1
        case 2: return typography.heading2
        case 3: return typography.bodySemibold
        default: return typography.secondarySemibold
        }
    }

    /// Bare `http://` or `https://` URLs (RFC 3986 ASCII characters only, so adjacent Chinese prose is never swallowed).
    /// A URL runs to a space or a CJK punctuation mark (`https://a.com/x，然后`), keeping a Chinese path
    /// (`https://zh.wikipedia.org/wiki/排队论`); the same boundary as desktop's `@streamdown/cjk`.
    static let bareURLPattern =
        #"https?://[^\s<>"`\x{3002}\x{FF0E}\x{FF0C}\x{3001}\x{FF1F}\x{FF01}\x{FF1A}\x{FF1B}\x{FF08}\x{FF09}\x{3010}\x{3011}\x{300C}\x{300D}\x{300E}\x{300F}\x{3008}\x{3009}\x{300A}\x{300B}]+"#
    private static let bareURL = try! NSRegularExpression(pattern: bareURLPattern, options: [.caseInsensitive])
    private static let trailingURLPunctuation = CharacterSet(charactersIn: ".,;:!?'\"]")

    /// Normalizes a link to an openable browser, mail, phone or map URL, rejecting local paths (`file://`, relative code
    /// paths) so non-openable references are never styled as dead blue links.
    static func openableURL(from url: URL) -> URL? {
        if let scheme = url.scheme?.lowercased() {
            if let number = ChatPhoneNumbers.number(from: url) { return ChatPhoneNumbers.url(calling: number) }
            if ChatMapLinks.isMap(url) { return ChatMapLinks.showing(url) }
            guard scheme == "http" || scheme == "https" || scheme == "mailto" else { return nil }
            return url
        }
        let raw = url.absoluteString.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !raw.isEmpty, !raw.hasPrefix("/"), !raw.hasPrefix("~"), !raw.hasPrefix(".") else { return nil }
        let hostPart = raw.split(separator: "/", maxSplits: 1).first.map(String.init) ?? ""
        guard hostPart.contains("."), !hostPart.contains(" ") else { return nil }
        let tld = hostPart.split(separator: ".").last?.lowercased() ?? ""
        // Avoid turning source file names like `ChatView.swift` or `project.yml` into `https://...` links.
        let codeExtensions: Set<String> = [
            "swift", "ts", "tsx", "js", "jsx", "mjs", "cjs", "json", "yml", "yaml", "md", "css", "html", "py", "sh",
            "txt", "log", "png", "jpg", "jpeg", "webp", "svg", "pdf", "lock",
        ]
        guard tld.count >= 2, !codeExtensions.contains(tld) else { return nil }
        return URL(string: "https://\(raw)").flatMap(openableURL(from:))
    }

    /// Resolves a Markdown link to an internal `gooko://` URI (valid `files` or `fs`), rejecting `pending` and unknown
    /// `gooko:` URIs so they never leak to Safari or turn into dead links.
    static func gookoLinkURL(from url: URL) -> URL? {
        guard let parsed = GookoURI.parse(url.absoluteString) else { return nil }
        switch parsed {
        case .file, .fs, .task:
            return url
        case .assistant, .new, .pending, .unknown:
            return nil
        }
    }

    /// A host path as written in a streaming message before server rewrite, decoded; nil for anything else.
    static func hostFilePath(raw: String) -> String? {
        if raw.lowercased().hasPrefix("file://") { return URL(string: raw)?.path }
        guard (raw.hasPrefix("/") && !raw.hasPrefix("//")) || raw.hasPrefix("~/") else { return nil }
        return raw.removingPercentEncoding ?? raw
    }

    /// Detects bare `http(s)://` URLs inside plain text and attaches `.link`, styling, and brand icons to those ranges.
    private static func applyBareURLs(
        to attributed: NSMutableAttributedString,
        linkColor: CGColor,
        font: UIFont
    ) {
        let string = attributed.string
        guard string.contains("://") else { return }
        let full = NSRange(location: 0, length: (string as NSString).length)
        for match in bareURL.matches(in: string, range: full).reversed() {
            var range = match.range
            let candidate = withoutProse((string as NSString).substring(with: range))
            range.length = (candidate as NSString).length
            guard range.length > 0, let url = URL(string: candidate), let valid = openableURL(from: url) else {
                continue
            }
            attributed.addAttribute(.link, value: valid, range: range)
            attributed.addAttribute(.ctForegroundColor, value: linkColor, range: range)
            attributed.addAttribute(.foregroundColor, value: UIColor(cgColor: linkColor), range: range)
            attributed.addAttribute(.font, value: linkFont(font), range: range)
            if let icon = ChatLinkIcon.match(url: valid) {
                let paragraph =
                    attributed.attribute(.paragraphStyle, at: range.location, effectiveRange: nil) as? NSParagraphStyle
                let prefix = ChatLinkIcon.attachment(
                    icon, font: font, url: valid, color: linkColor, paragraphStyle: paragraph)
                attributed.insert(prefix, at: range.location)
                addMarkGap(to: attributed, before: range.location)
            }
        }
    }

    /// An address without the sentence's own marks after it; a bracket stays when it was opened in the address (as
    /// Wikipedia's are).
    static func withoutProse(_ address: String) -> String {
        var url = address
        while let last = url.unicodeScalars.last {
            let closesNothing =
                last == ")" && url.filter { $0 == ")" }.count > url.filter { $0 == "(" }.count
            guard closesNothing || trailingURLPunctuation.contains(last) else { break }
            url.removeLast()
        }
        return url
    }

    /// The font of a link in text of this font: medium, as on the desktop; bold text stays bold.
    static func linkFont(_ font: UIFont) -> UIFont {
        let traits = font.fontDescriptor.symbolicTraits
        if traits.contains(.traitBold) { return font }
        let medium = UIFont.systemFont(ofSize: font.pointSize, weight: .medium)
        guard traits.contains(.traitItalic),
            let italic = medium.fontDescriptor.withSymbolicTraits([medium.fontDescriptor.symbolicTraits, .traitItalic])
        else { return medium }
        return UIFont(descriptor: italic, size: font.pointSize)
    }

    private static func appendInline(_ piece: NSAttributedString, to text: NSMutableAttributedString) {
        let end = text.length
        text.append(piece)
        if piece.length > 0, piece.attribute(.gookoLinkIcon, at: 0, effectiveRange: nil) != nil {
            addMarkGap(to: text, before: end)
        }
    }

    /// What needs no gap before a mark: a space, an opening bracket or quote, and the full-width marks, which end in a
    /// blank of their own (the desktop's `NO_GAP_AFTER`).
    private static let noGapAfter = CharacterSet.whitespacesAndNewlines.union(
        CharacterSet(charactersIn: "([{\"'“‘/（［【〔《〈「『、，。；：！？"))

    /// Sets a mark off from the text right before it: more room after that character, so none at the start of a line.
    private static func addMarkGap(to text: NSMutableAttributedString, before location: Int) {
        guard location > 0 else { return }
        let range = (text.string as NSString).rangeOfComposedCharacterSequence(at: location - 1)
        guard let last = (text.string as NSString).substring(with: range).unicodeScalars.last,
            !noGapAfter.contains(last)
        else { return }
        let font = text.attribute(.font, at: range.location, effectiveRange: nil) as? UIFont ?? ChatMetrics.body
        let kern = text.attribute(.kern, at: range.location, effectiveRange: nil) as? CGFloat ?? 0
        text.addAttribute(.kern, value: kern + ChatLinkIcon.leadingGap(for: font), range: range)
    }

    private static func inline(
        _ run: AttributedString.Runs.Run,
        content: String,
        style: Style,
        heading: Int = 0,
        quoteDepth: Int = 0,
        isHeader: Bool = false,
        inTable: Bool = false,
        previousLink: inout URL?
    ) -> NSMutableAttributedString {
        let intent = run.inlinePresentationIntent ?? []
        let typo = style.palette.typography
        let base = inTable ? typo.secondary : style.baseFont
        var font = heading > 0 ? headingFont(heading, base: base, typography: typo) : base
        if intent.contains(.stronglyEmphasized) || isHeader {
            font = UIFont.systemFont(ofSize: font.pointSize, weight: .semibold)
        }
        if intent.contains(.emphasized),
            let italic = font.fontDescriptor.withSymbolicTraits([font.fontDescriptor.symbolicTraits, .traitItalic])
        {
            font = UIFont(descriptor: italic, size: font.pointSize)
        }
        var color = quoteDepth > 0 ? style.secondaryColor : style.textColor
        var attributes: [NSAttributedString.Key: Any] = [:]
        var text = content
        var isPill = false

        // A single newline, which Foundation gives as a space: a line break, as on the desktop (`remarkLineBreaks`).
        // CommonMark joins the lines for text wrapped by hand; in a chat a line ends only where one is meant.
        if intent.contains(.softBreak) { text = "\u{2028}" }
        if !intent.contains(.code), text.range(of: "<br", options: .caseInsensitive) != nil {
            text = breakTag.stringByReplacingMatches(
                in: text, range: NSRange(text.startIndex..., in: text), withTemplate: "\u{2028}")
        }
        if intent.contains(.code) {
            let pillLimit = inTable ? 22 : ChatMetrics.pillMaxCharacters
            isPill = !content.contains("\n") && content.count <= pillLimit
            font = inTable || isCompact(base, typo) ? typo.footnoteMono : typo.mono
        }
        // Foundation's GFM autolink greedily absorbs adjacent CJK text after a bare URL (e.g. "https://a.com/x，以及").
        // When the link text itself is a bare URL containing non-ASCII characters, re-parse via `applyBareURLs` so the
        // URL stays valid and trailing Chinese prose stays plain text.
        let isGreedyAutolink =
            run.link != nil
            && !intent.contains(.code)
            && (text.lowercased().hasPrefix("http://") || text.lowercased().hasPrefix("https://"))
            && text.unicodeScalars.contains { !$0.isASCII }

        var linkIconPrefix: NSAttributedString?
        if !isGreedyAutolink, let link = run.link,
            let openable = gookoLinkURL(from: link) ?? openableURL(from: link)
        {
            color = style.linkColor
            if !intent.contains(.code) { font = linkFont(font) }
            attributes[.link] = openable
            if previousLink != openable,
                let icon = ChatLinkIcon.match(url: openable)
                    ?? .forHostLink(openable, files: style.files, tasks: style.tasks)
            {
                let iconFont = heading > 0 ? headingFont(heading, base: base, typography: typo) : base
                linkIconPrefix = ChatLinkIcon.attachment(icon, font: iconFont, url: openable, color: style.linkColor)
            }
            previousLink = openable
        } else {
            previousLink = nil
        }
        if run.imageURL != nil {
            // Only reached inside a table cell (prose images become blocks): show the alt text.
            color = style.secondaryColor
            text = content.isEmpty ? L10n.t("common.image") : content
        }
        if intent.contains(.strikethrough) {
            attributes[.gookoStrike] = true
        }
        if quoteDepth > 0 {
            attributes[.gookoQuote] = quoteDepth
        }
        attributes[.font] = font
        attributes[.ctForegroundColor] = color
        attributes[.foregroundColor] = UIColor(cgColor: color)
        let result =
            isPill
            ? pill(text, font: font, attributes: attributes)
            : NSMutableAttributedString(string: text, attributes: attributes)
        if let linkIconPrefix {
            result.insert(linkIconPrefix, at: 0)
        }
        if !intent.contains(.code), attributes[.link] == nil, run.imageURL == nil {
            applyBareURLs(to: result, linkColor: style.linkColor, font: font)
            ChatMention.apply(to: result, targets: style.mentions)
        }
        return result
    }

    /// Inline code on a pill. Narrow no-break spaces give it its side padding (kerned to it) and keep the padding on the
    /// line of the code beside it. The code itself may wrap, as on the web.
    static func pill(
        _ code: String, font: UIFont, attributes: [NSAttributedString.Key: Any]
    ) -> NSMutableAttributedString {
        var attributes = attributes
        attributes[.font] = font
        attributes[.gookoPill] = true
        let out = NSMutableAttributedString(string: "\u{202F}\(code)\u{202F}", attributes: attributes)
        let kern = pillPaddingKern(font: font, side: ChatTextLayout.pillInset(for: font).width)
        out.addAttribute(.kern, value: kern, range: NSRange(location: 0, length: 1))
        out.addAttribute(.kern, value: kern, range: NSRange(location: out.length - 1, length: 1))
        return out
    }

    /// The kern that narrows a pill's padding space to `side` points: in a monospaced font the space is nearly a whole
    /// cell wide, which left the code floating in its pill.
    private static func pillPaddingKern(font: UIFont, side: CGFloat) -> CGFloat {
        let space = NSAttributedString(string: "\u{202F}", attributes: [.font: font])
        let width = CTLineGetTypographicBounds(CTLineCreateWithAttributedString(space), nil, nil, nil)
        return min(0, side - CGFloat(width))
    }

    /// A Markdown image on another server, as a link to tap (its alt text, else its host); nil for anything else.
    static func remoteImageLink(alt: String, source: String, font: UIFont, linkColor: CGColor) -> NSAttributedString? {
        guard let url = URL(string: source), let scheme = url.scheme?.lowercased(),
            scheme == "http" || scheme == "https",
            let openable = openableURL(from: url)
        else { return nil }
        let text = NSMutableAttributedString(
            attributedString: label(alt.isEmpty ? (url.host ?? source) : alt, font: font, color: linkColor))
        text.addAttribute(.link, value: openable, range: NSRange(location: 0, length: text.length))
        return text
    }

    /// Plain styled text (labels inside rows: thinking, notices, tool output).
    static func label(_ text: String, font: UIFont, color: CGColor, lineSpacing: CGFloat = 2) -> NSAttributedString {
        let paragraph = NSMutableParagraphStyle()
        paragraph.lineSpacing = lineSpacing
        paragraph.lineBreakMode = .byWordWrapping
        return NSAttributedString(
            string: text,
            attributes: [
                .font: font,
                .ctForegroundColor: color,
                .foregroundColor: UIColor(cgColor: color),
                .paragraphStyle: paragraph,
            ])
    }
}

extension ChatMarkdown {
    /// A thought in the process timeline: its inline Markdown (bold, italic, code) drawn, never the markers. `tail`
    /// keeps only its last characters on one run of text, for a live row that follows the thought as it is written.
    static func thought(_ text: String, font: UIFont, color: CGColor, tail: Int? = nil) -> NSAttributedString {
        let options = AttributedString.MarkdownParsingOptions(
            allowsExtendedAttributes: false,
            interpretedSyntax: .inlineOnlyPreservingWhitespace,
            failurePolicy: .returnPartiallyParsedIfPossible
        )
        let out = NSMutableAttributedString()
        let prepared = cjkFriendlyEmphasis(text)
        if var parsed = try? AttributedString(markdown: prepared, options: options) {
            if prepared != text { parsed = removingCJKSentinels(parsed) }
            for run in parsed.runs {
                let intent = run.inlinePresentationIntent ?? []
                var runFont = font
                if intent.contains(.code) {
                    runFont = UIFont.monospacedSystemFont(ofSize: font.pointSize, weight: .regular)
                } else {
                    if intent.contains(.stronglyEmphasized) {
                        runFont = UIFont.systemFont(ofSize: font.pointSize, weight: .medium)
                    }
                    if intent.contains(.emphasized),
                        let italic = runFont.fontDescriptor.withSymbolicTraits([
                            runFont.fontDescriptor.symbolicTraits, .traitItalic,
                        ])
                    {
                        runFont = UIFont(descriptor: italic, size: font.pointSize)
                    }
                }
                // A marker still waiting for its other half while the thought streams ("**Insp") is not shown either; one
                // standing alone ("x ** 2") is text.
                let shown =
                    intent.contains(.code)
                    ? String(parsed[run.range].characters)
                    : String(parsed[run.range].characters).replacingOccurrences(
                        of: #"(?<!\S)(?:`+|\*\*|~~)(?=\S)|(?<=\S)(?:`+|\*\*|~~)(?!\S)"#, with: "",
                        options: .regularExpression)
                out.append(NSAttributedString(string: shown, attributes: [.font: runFont]))
            }
        } else {
            out.append(NSAttributedString(string: text, attributes: [.font: font]))
        }
        if let tail, out.length > tail {
            let whole = out.string as NSString
            let start = whole.rangeOfComposedCharacterSequence(at: out.length - tail).location
            out.deleteCharacters(in: NSRange(location: 0, length: start))
            out.mutableString.replaceOccurrences(of: "\n", with: " ", range: NSRange(location: 0, length: out.length))
            out.insert(NSAttributedString(string: "…", attributes: [.font: font]), at: 0)
        }
        let paragraph = NSMutableParagraphStyle()
        paragraph.lineSpacing = 2
        paragraph.lineBreakMode = .byWordWrapping
        out.addAttributes(
            [.ctForegroundColor: color, .foregroundColor: UIColor(cgColor: color), .paragraphStyle: paragraph],
            range: NSRange(location: 0, length: out.length))
        return out
    }
}
