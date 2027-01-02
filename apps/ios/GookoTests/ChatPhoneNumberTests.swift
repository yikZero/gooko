import Foundation
import Testing
import UIKit

@testable import Gooko

/// Which numbers in a message call somebody when they are tapped, and which do nothing. All numbers are made up.
@Suite("Phone numbers in a message")
@MainActor
struct ChatPhoneNumberTests {
    private let palette = ChatPalette.resolve(UITraitCollection(userInterfaceStyle: .light))

    private func style(streaming: Bool = false) -> ChatMarkdown.Style {
        var style = ChatMarkdown.Style(
            textColor: palette.label, secondaryColor: palette.muted, linkColor: palette.link, palette: palette)
        style.streaming = streaming
        return style
    }

    private func texts(_ markdown: String, streaming: Bool = false) -> [NSAttributedString] {
        ChatMarkdown.blocks(markdown, style: style(streaming: streaming)).flatMap { block -> [NSAttributedString] in
            switch block {
            case .text(let text): return [text]
            case .table(let rows): return rows.flatMap { $0 }
            default: return []
            }
        }
    }

    /// Each link as `words>address`.
    private func links(_ texts: [NSAttributedString]) -> [String] {
        texts.flatMap { text in
            var out: [String] = []
            text.enumerateAttribute(.link, in: NSRange(location: 0, length: text.length)) { value, range, _ in
                guard let url = value as? URL else { return }
                out.append("\((text.string as NSString).substring(with: range))>\(url.absoluteString)")
            }
            return out
        }
    }

    private func inReply(_ markdown: String) -> [String] { links(texts(markdown)) }
    private func inBubble(_ text: String) -> [String] { links([ChatMarkdown.typed(text, style: style())]) }

    @Test(
        "A phone number is a link without the marks around it, in a reply and in the person's own message",
        arguments: [
            ("（0571-55550123），确认时间", ["0571-55550123>tel:0571-55550123"]),
            ("订位 400-555-0123", ["400-555-0123>tel:400-555-0123"]),
            ("打给13800138000吧", ["13800138000>tel:13800138000"]),
            ("电话：138-0013-8000，到了再打", ["138-0013-8000>tel:138-0013-8000"]),
            ("电话 +86 138 0013 8000", ["+86 138 0013 8000>tel:+86-138-0013-8000"]),
            ("Front desk: (415) 555-0123.", ["(415) 555-0123>tel:415-555-0123"]),
            ("0571-55550123 转 802", ["0571-55550123 转 802>tel:0571-55550123;802"]),
            ("(415) 555-0123 extension 12345678", ["(415) 555-0123 extension 12345678>tel:415-555-0123;12345678"]),
            // Begins like an emergency number.
            ("(120) 5555 0123 转 802", ["(120) 5555 0123 转 802>tel:120-5555-0123;802"]),
            // No extension one can dial: the number alone, and the next one for itself.
            (
                "0571-55550123 (802-7) 138-0013-8000",
                ["0571-55550123>tel:0571-55550123", "138-0013-8000>tel:138-0013-8000"]
            ),
            ("急救打 120，客服 95511", ["120>tel:120"]),
            // The system finds only the last of these.
            (
                "0571-55550123、138-0013-8000",
                ["0571-55550123>tel:0571-55550123", "138-0013-8000>tel:138-0013-8000"]
            ),
            ("13800138000/13900139000", ["13800138000>tel:13800138000", "13900139000>tel:13900139000"]),
            ("4008-123-123 或 4005550123", ["4008-123-123>tel:4008-123-123", "4005550123>tel:4005550123"]),
        ])
    func found(text: String, expected: [String]) {
        #expect(inReply(text) == expected)
        #expect(inBubble(text) == expected)
    }

    @Test(
        "Ids, dates, times, amounts, versions and addresses of computers call nobody",
        arguments: [
            "run 51361621990", "单号 61234567890", "订单号 13800138000123", "1234567890123456", "123456789012345678",
            "4567 8901 2345 6789", "#421 和 PR 12345", "2026-12-31 19:03:22", "12月31日 19:03", "20261231",
            "¥12,345.67", "12345678.90 元", "0.14.1", "192.168.1.30:42590", "1735639462.123456",
            // These the system takes for numbers, on an iPhone some that it does not on a Mac.
            "构建 55550123", "时间戳 1735639462，1735639462123", "端口 42590-42599", "每月 300–1000 元", "10000-20000 元",
            "坐标 31.2304, 121.4737", "PR #230 #414 2026", "1 234 567 890 行", "1024 2048 4096", "打 100 分，打 800 折",
            "call 200 times", "客服 95511", "0.123456789", "121.47371234", "+12345678.90", "0.14.1234567",
            "/13800138000", "runs/1234567890/13800138000",
        ])
    func notFound(text: String) {
        #expect(inReply(text).isEmpty)
        #expect(inBubble(text).isEmpty)
    }

    @Test("A number is a link in a list, a quote, a heading, a table and in bold, with the weight its text has")
    func places() throws {
        let markdown = """
            ## 前台 0571-55550123

            1. 王经理 138-0013-8000
            2. 13900139000

            > 打 **120**，再打 400-555-0123

            | 店 | 电话 |
            | --- | --- |
            | 西湖 | 0571-55550124 转 802 |
            """
        #expect(
            inReply(markdown) == [
                "0571-55550123>tel:0571-55550123", "138-0013-8000>tel:138-0013-8000", "13900139000>tel:13900139000",
                "120>tel:120", "400-555-0123>tel:400-555-0123", "0571-55550124 转 802>tel:0571-55550124;802",
            ])
        let heading = try #require(texts(markdown).first)
        let range = (heading.string as NSString).range(of: "0571")
        let font = try #require(heading.attribute(.font, at: range.location, effectiveRange: nil) as? UIFont)
        #expect(font.fontDescriptor.symbolicTraits.contains(.traitBold))
        let color = heading.attribute(.ctForegroundColor, at: range.location, effectiveRange: nil) as CFTypeRef?
        #expect(color.map { CFEqual($0, palette.link) } == true)
    }

    @Test("Code of any length and what is a link already stay as they are")
    func codeAndLinks() {
        let long = "call --number 138-0013-8000 --from 0571-55550123"
        #expect(inReply("`138-0013-8000` 和 `\(long)`\n\n```\n138-0013-8000\n```").isEmpty)
        #expect(inBubble("`138-0013-8000` 和 `\(long)`\n```\n138-0013-8000\n```").isEmpty)
        #expect(
            inReply("[打 138-0013-8000](https://example.com/a)") == ["打 138-0013-8000>https://example.com/a"])
        #expect(inReply("13800138000@example.com") == ["13800138000@example.com>mailto:13800138000@example.com"])
        #expect(inBubble("13800138000@example.com").isEmpty)
        #expect(
            inReply("https://example.com/138-0013-8000") == [
                "https://example.com/138-0013-8000>https://example.com/138-0013-8000"
            ])
    }

    @Test(
        "A tel: link someone wrote calls a number and nothing else",
        arguments: [
            ("tel:0571-55550123", "tel:0571-55550123"), ("TEL:057155550123", "tel:057155550123"),
            ("tel://10086", "tel:10086"), ("tel:+86%20138%200013%208000", "tel:+86-138-0013-8000"),
            // The system reads the extension only the way it writes it itself.
            ("tel:0571-55550123;ext=802", "tel:0571-55550123;802"),
            // Orders to the network, digits dialed by themselves once the call is answered, and what is no number.
            ("tel:**21*13800138000%23", nil), ("tel:*%2306%23", nil), ("tel:13800138000#1", nil),
            ("tel:13800138000,,1", nil), ("tel:13800138000%2C1", nil), ("tel:%EF%BC%8A06", nil),
            ("tel:13800138000?x=1", nil), ("tel:1-800-FLOWERS", nil), ("tel:", nil),
        ] as [(String, String?)])
    func written(address: String, opens: String?) throws {
        let url = try #require(URL(string: address))
        #expect(ChatMarkdown.openableURL(from: url)?.absoluteString == opens)
        #expect(inReply("[前台](\(address))") == (opens.map { ["前台>\($0)"] } ?? []))
    }

    /// Every number as it is written, letter by letter: what has become a link stays one, and ends as the message shows it.
    @Test(
        "While a reply is written, no number becomes a link and then text again",
        arguments: [
            "单号 13800138000123 已发", "run 138001380001", "电话 138-0013-8000，谢谢", "**电话**：**138-0013-8000**\n\n下一段",
            "0571-55550123 转 802。", "0571-55550123 转 802-7 号", "13800138000.5 元", "13800138000-7a 号",
            "- 138-0013-8000\n- 13900139000\n- 单号 139001390001", "13800138000/13900139000 都行",
            "| 店 | 电话 |\n| --- | --- |\n| 西湖 | 13800138000 |\n| 单号 | 13800138000123 |\n\n完",
            "电话 13800138000\n1. 下一步", "电话 13800138000\n![图](https://example.com/a.png)", "+86–138–0013–8000。",
            "| 图 | 单号 |\n| --- | --- |\n| ![店](https://example.com/a.png) | 1 |\n| 无 | 13800138000123 |\n\n完",
            "13800138000/13900139000@example.com", "打 120\n1200 次", "[前台](tel:0571-55550123) 或 `138-0013-8000`",
        ])
    func arriving(reply: String) {
        var shown: [String] = []
        var soFar = ""
        for character in reply {
            soFar.append(character)
            let now = links(texts(soFar, streaming: true))
            for (index, link) in shown.enumerated() {
                let words = link.prefix { $0 != ">" }
                #expect(
                    now.count > index && now[index].hasPrefix(words), "\(link) is gone at \(soFar.debugDescription)")
            }
            shown = now
        }
        let whole = links(texts(reply))
        #expect(whole.count >= shown.count)
        #expect(zip(whole, shown).allSatisfy { $0.hasPrefix($1.prefix { $0 != ">" }) })
    }

    @Test("A number at the very end waits while more may come, and is a link once the reply is over")
    func atTheEnd() {
        #expect(links(texts("电话 138-0013-8000", streaming: true)).isEmpty)
        #expect(inReply("电话 138-0013-8000") == ["138-0013-8000>tel:138-0013-8000"])
    }

    @Test("The menu of a number says and copies the number that is called, whatever the words of the link are")
    func menu() async throws {
        let reply = ProjectedEntry.assistant(
            ProjectedAssistantEntry(
                seq: 9001, id: "reply", parts: [.text(text: "[400-555-0123](tel:0571-55550123;ext=802)")]))
        let lab = try ChatLab(
            "phone-menu", history: [.user(ProjectedUserEntry(seq: 9000, id: "ask", text: "前台电话？")), reply])
        defer { lab.close() }
        await lab.pass(800)
        let row = try #require(lab.controller.rows.last)
        let layout = try #require(lab.controller.displayed[row.id])
        let links = layout.nodes.flatMap { node -> [ChatTextLayout.Link] in
            if case .text(_, let text) = node { text.linkEntries } else { [] }
        }
        let link = try #require(links.first?.url)
        let menu = try #require(lab.controller.rowMenu(row, link: link, press: nil).children.first as? UIMenu)
        #expect(menu.title == "0571-55550123;802")
        let copy = try #require(menu.children.last as? UIAction)
        copy.performWithSender(nil, target: nil)
        #expect(UIPasteboard.general.string == "0571-55550123;802")
    }
}
