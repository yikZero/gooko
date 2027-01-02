import Foundation
import Testing
import UIKit

@testable import Gooko

/// Which addresses in a message lead to a map, which words with a number do not, and what a map link may open. All
/// addresses are made up or those of well-known roads.
@Suite("Addresses in a message")
@MainActor
struct ChatAddressTests {
    private let shown = ShownLinks()

    /// The tests run in English, in the United States. There the system finds no Chinese address; it does as soon as
    /// Chinese is among the phone's languages.
    private func withChinese<T>(_ body: () -> T) -> T {
        let settings = UserDefaults.standard
        let before = settings.volatileDomain(forName: UserDefaults.argumentDomain)
        var chinese = before
        chinese["AppleLanguages"] = ["en", "zh-Hans"]
        settings.setVolatileDomain(chinese, forName: UserDefaults.argumentDomain)
        defer { settings.setVolatileDomain(before, forName: UserDefaults.argumentDomain) }
        return body()
    }

    private func addresses(_ links: [String]) -> [String] {
        links.compactMap { link in
            let parts = link.split(separator: ">", maxSplits: 1).map(String.init)
            guard let url = URL(string: parts[1]), let name = ChatMapLinks.name(from: url) else { return nil }
            #expect(name == parts[0], "a map shows what the words say")
            return name
        }
    }

    @Test(
        "An address is a link without the words and marks around it, in a reply and in the person's own message",
        arguments: [
            ("文三路131号华维大厦1楼", ["文三路131号华维大厦1楼"]),
            ("地址：杭州市西湖区文三路100号，电话 …", ["杭州市西湖区文三路100号"]),
            ("全季酒店（文三路131号华维大厦1楼），12-31 入住", ["文三路131号华维大厦1楼"]),
            ("全季酒店，文三路131号，12-31 入住", ["文三路131号"]),
            ("新荣记（临海大道239号，电话 …）", ["临海大道239号"]),
            ("Hotel: 500 Example Street, Springfield, IL 62701.", ["500 Example Street, Springfield, IL 62701"]),
            ("去文三路131号吃饭", ["文三路131号"]), ("新店开在东大街 12 号", ["东大街 12 号"]),
            ("寄到 杭州市西湖区文三路100号 张三 收", ["杭州市西湖区文三路100号"]),
            // The system finds nothing in these, or one address.
            ("应该寄到秋涛路 166 号", ["秋涛路 166 号"]), ("餐厅 文三路131号", ["文三路131号"]),
            ("从文三路131号走到龙井路1号", ["文三路131号", "龙井路1号"]),
            ("滨江区江南大道 588 号恒鑫大厦 3 层", ["滨江区江南大道 588 号恒鑫大厦 3 层"]),
            ("天目山路 148 号", ["天目山路 148 号"]), ("深圳市福田区福华一路 88 号", ["深圳市福田区福华一路 88 号"]),
            ("成都市锦江区红星路三段1号", ["成都市锦江区红星路三段1号"]),
            ("解放路 12-3 号", ["解放路 12-3 号"]),
            ("350 Fifth Avenue, New York, NY 10118", ["350 Fifth Avenue, New York, NY 10118"]),
        ])
    func found(text: String, expected: [String]) {
        withChinese {
            #expect(addresses(shown.inReply(text)) == expected)
            #expect(addresses(shown.inBubble(text)) == expected)
        }
    }

    @Test(
        "Plans, rooms, buildings, metro lines, dates and other words with a number are no address",
        arguments: [
            "思路 1 号", "套路2号", "线路2号", "这条路 2 号", "修改 5 号楼的文案", "29号手术", "第 3 号方案",
            "优化思路 2 号", "出路 1 号方案", "换条山路 3 号", "人生道路 1 号", "园区线路 2 号", "小区道路 2 号", "社区马路 1 号", "第一道 2 号", "走老路 2 号",
            "高速路 15 号开通", "沿着大道 1 号",
            "消息通道 3 号", "销售渠道 2 号", "他知道 5 号开会", "印刷电路 3 号板", "马路对面 2 号门", "过马路 2 次",
            "解放路 2 号线", "世纪大道站 2 号线", "人民路站 3 号口", "学院路 5 路车", "公交线路 12 号", "地铁 2 号线换 4 号线",
            "12 号楼 3 单元 502 室", "房间号 1208", "12 月 31 号在路上", "31 号 19:03", "登机口 12 号", "3 号弄错了",
            "Step 12 Drive sync", "Open 2 Square Brackets", "Draw 10 Road Signs in Paris", "500 Example Street",
        ])
    func notFound(text: String) {
        withChinese {
            #expect(shown.inReply(text).isEmpty)
            #expect(shown.inBubble(text).isEmpty)
        }
    }

    @Test(
        "An address is a link in a list, a quote, a table and in bold, beside a phone number, and not in code or a link"
    )
    func places() {
        let markdown = """
            - **酒店**：文三路131号，电话 0571-55550123
            - 餐厅 **龙井路1号**0571-55550124

            > 集合点：解放路89号门口

            | 店 | 地址 |
            | --- | --- |
            | 西湖 | 杭州市西湖区文三路100号 |

            `文三路131号` [文三路131号](https://example.com/a)

            ```
            文三路131号
            ```
            """
        withChinese {
            #expect(
                shown.inReply(markdown).map { $0.prefix { $0 != ">" } } == [
                    "文三路131号", "0571-55550123", "龙井路1号", "0571-55550124", "解放路89号", "杭州市西湖区文三路100号", "文三路131号",
                ])
            #expect(shown.inReply(markdown).last == "文三路131号>https://example.com/a")
            #expect(shown.inBubble("`文三路131号`\n```\n文三路131号\n```").isEmpty)
        }
    }

    @Test(
        "While a reply is written, no address becomes a link and then text again, or a longer one",
        arguments: [
            "全季酒店（文三路131号华维大厦1楼），12-31 入住", "文三路131号弄错了，是龙井路1号。", "人民路 2 号线，解放路 2 号。",
            "从文三路131号走到龙井路1号，再打 0571-55550123。", "龙井路1号0571-55550123，谢谢",
            "- 文三路131号\n- 思路 1 号\n- 龙井路1号", "**地址**：**文三路131号**\n\n下一段",
            "Hotel: 500 Example Street, Springfield, IL 62701, (415) 555-0123.\n\nSee you",
            "| 店 | 地址 |\n| --- | --- |\n| 西湖 | 文三路131号华维大厦1楼 |\n| 滨江 | 龙井路1号 |\n\n完",
        ])
    func arriving(reply: String) {
        withChinese {
            shown.checkArriving(reply, mayGrow: false)
            #expect(shown.links(shown.texts("酒店在文三路131号", streaming: true)).isEmpty)
        }
    }

    @Test(
        "A map link someone wrote shows a place: a route becomes its destination, and nothing else is passed on",
        arguments: [
            (
                "iosamap://poi?sourceApplication=x&name=%E5%BA%97&backScheme=evil",
                "iosamap://poi?sourceApplication=Gooko&name=%E5%BA%97&dev=0"
            ),
            (
                "iosamap://navi?sourceApplication=x&poiname=A&lat=30.1&lon=120.1&dev=1&style=2",
                "iosamap://viewMap?sourceApplication=Gooko&poiname=A&lat=30.1&lon=120.1&dev=1"
            ),
            ("iosamap://path?sname=A&dname=B&t=0", "iosamap://poi?sourceApplication=Gooko&name=B&dev=0"),
            ("iosamap://navi?style=2", nil), ("iosamap://viewMap?lat=999&lon=1", nil), ("iosamap://openFeature", nil),
            (
                "https://uri.amap.com/navigation?to=120.1,30.1,A&callnative=1",
                "iosamap://viewMap?sourceApplication=Gooko&poiname=A&lat=30.1&lon=120.1&dev=0"
            ),
            // Shows a place already, in the browser.
            ("https://uri.amap.com/search?keyword=A", "https://uri.amap.com/search?keyword=A"),
            ("https://maps.apple.com/?q=A+B&ll=30.1,120.1&x=1", "https://maps.apple.com/?ll=30.1,120.1&q=A%20B"),
            ("maps://?q=A", "https://maps.apple.com/?q=A"), ("maps:?daddr=A&dirflg=d", "https://maps.apple.com/?q=A"),
            ("http://maps.apple.com/?saddr=A&daddr=B%26C", "https://maps.apple.com/?q=B%26C"),
            (
                "https://maps.apple.com/directions?source=A&destination=B&mode=driving",
                "https://maps.apple.com/?q=B"
            ),
            ("https://maps.apple.com/directions?mode=driving", nil),
            ("https://maps.apple.com/?saddr=A&daddr=B&t=m&ll=1,2", "https://maps.apple.com/?q=B"),
            ("https://maps.apple.com/directions?mode=driving&t=m", nil), ("maps://directions?mode=driving", nil),
            ("maps.apple.com/directions?source=A&destination=B", "https://maps.apple.com/?q=B"),
            ("https://maps.apple.com./directions?destination=B", "https://maps.apple.com/?q=B"),
            (
                "https://uri.amap.com./navigation;x=1?to=120.1,%2030.1,%20A&coordinate=WGS84",
                "iosamap://viewMap?sourceApplication=Gooko&poiname=A&lat=30.1&lon=120.1&dev=1"
            ),
            ("https://maps.apple.com/p/abc", "https://maps.apple.com/p/abc"),
        ] as [(String, String?)])
    func written(address: String, opens: String?) throws {
        let url = try #require(URL(string: address))
        let openable = ChatMarkdown.openableURL(from: url)
        #expect(openable?.absoluteString == opens)
        // Read again at the tap.
        #expect(openable.flatMap(ChatMarkdown.openableURL(from:)) == openable)
        #expect(shown.inReply("[店](\(address))") == (opens.map { ["店>\($0)"] } ?? []))
    }

    @Test("A tap opens Amap where it is installed and Apple Maps where not, and searches without the floor or the room")
    func destination() throws {
        // Without this the system says of every app that it is not there.
        let asked = Bundle.main.object(forInfoDictionaryKey: "LSApplicationQueriesSchemes") as? [String]
        #expect(asked == ["iosamap"])
        func opens(_ address: String, hasAmap: Bool) throws -> String? {
            let url = try #require(ChatMapLinks.url(showing: address))
            return ChatMapLinks.destination(of: url) { _ in hasAmap }?.absoluteString.removingPercentEncoding
        }
        let amap = "iosamap://poi?sourceApplication=Gooko&name="
        let apple = "https://maps.apple.com/search?query="
        #expect(try opens("文三路131号", hasAmap: true) == "\(amap)文三路131号&dev=0")
        #expect(try opens("文三路131号", hasAmap: false) == "\(apple)文三路131号")
        for (address, searched) in [
            ("文三路131号华维大厦1楼", "文三路131号华维大厦"), ("江南大道 588 号恒鑫大厦 3 层", "江南大道 588 号恒鑫大厦"),
            ("延安路292号3幢2单元502室", "延安路292号3幢"), ("建国路88号现代城A座1203室", "建国路88号现代城A座"), ("武林路 200 号二楼", "武林路 200 号"),
            ("文三路100号12号楼", "文三路100号12号楼"), ("1楼", "1楼"),
            ("建国路88号SOHO3楼", "建国路88号SOHO"), ("文三路131号负1层", "文三路131号"), ("解放路100号第一楼", "解放路100号第一楼"),
        ] {
            #expect(try opens(address, hasAmap: true) == "\(amap)\(searched)&dev=0")
        }
        let point = try #require(URL(string: "iosamap://viewMap?poiname=A&lat=30.1&lon=120.1&dev=0"))
        #expect(
            ChatMapLinks.destination(of: point) { _ in false }?.absoluteString
                == "https://maps.apple.com/place?coordinate=30.1,120.1&name=A")
        #expect(
            ChatMapLinks.name(from: try #require(URL(string: "iosamap://viewMap?lat=30.1&lon=120.1"))) == "30.1,120.1")
        // Written for Apple Maps, it stays there.
        let written = try #require(URL(string: "https://maps.apple.com/?q=A"))
        #expect(ChatMapLinks.destination(of: written) { _ in true } == written)
    }

    @Test("The menu of an address says and copies all of it, whatever the words of the link are")
    func menu() async throws {
        let address = "500 Example Street, Springfield, IL 62701"
        let reply = ProjectedEntry.assistant(
            ProjectedAssistantEntry(
                seq: 9001, id: "reply",
                parts: [.text(text: "[Hotel](https://maps.apple.com/?daddr=\(address.replacing(" ", with: "+")))")]))
        let lab = try ChatLab(
            "address-menu", history: [.user(ProjectedUserEntry(seq: 9000, id: "ask", text: "Where?")), reply])
        defer { lab.close() }
        await lab.pass(800)
        let row = try #require(lab.controller.rows.last)
        let layout = try #require(lab.controller.displayed[row.id])
        let links = layout.nodes.flatMap { node -> [ChatTextLayout.Link] in
            if case .text(_, let text) = node { text.linkEntries } else { [] }
        }
        let link = try #require(links.first?.url)
        let menu = try #require(lab.controller.rowMenu(row, link: link, press: nil).children.first as? UIMenu)
        #expect(menu.title == address)
        let copy = try #require(menu.children.last as? UIAction)
        copy.performWithSender(nil, target: nil)
        #expect(UIPasteboard.general.string == address)
    }
}
