import Foundation

/// Street addresses in a message, as links that show them on a map.
///
/// The system finds them (`NSDataDetector`), but it takes any word that ends in 路 or 道 and has a number after it for a
/// street: "思路 1 号", "这条线路 3 号". An address that is missed can still be copied, and a link that leads nowhere is
/// worse, so a Chinese one needs a street that is no common word, and a Western one its city.
///
/// On a phone with neither Chinese nor Japanese among its languages and a region outside China the system finds no
/// Chinese address at all.
enum ChatStreetAddresses {
    /// Safe on any thread, as every `NSRegularExpression` is.
    private static let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.address.rawValue)

    /// A street and a number: 文三路 131 号, 红星路三段1号; 500 Example Street. Only there the detector is asked. Not the
    /// line, exit or gate of a metro: 2 号线, 3 号口.
    private static let chinese = try! NSRegularExpression(
        pattern: #"[路街道巷弄](?:(?![路街道巷弄站口第的在是有和与及到])\p{Han}){0,3} ?[0-9]{1,5}(?:-[0-9]{1,4})? ?[号弄]"#
            + "(?!线|口|出口|入口|门(?!口)|桌|柜|窗口|机|台|位|车|灯|杆)")
    private static let western = try! NSRegularExpression(
        pattern: #"(?<![0-9A-Za-z.,])[0-9]{1,5}[A-Za-z]?(?:-[0-9]{1,5})? (?:[\p{Lu}0-9][\p{L}0-9.'’]* ){1,4}"#
            + "(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Boulevard|Blvd|Way"
            + "|Square|Sq|Court|Ct|Place|Pl|Loop|Highway|Hwy|Parkway|Pkwy|Terrace|Row)"
            + #"(?![\p{L}0-9])"#)

    /// An address ends at these. In a sentence the detector misses many that it finds by themselves.
    private static let bounds = CharacterSet.newlines.union(
        CharacterSet(charactersIn: "\t，。；：、！？（）()「」『』【】《》“”"))
    /// How much around a street and its number belongs to it: the city and the district before, the building after.
    private static let (before, after) = (24, 24)
    private static let westernAfter = 60

    /// Words, not names of streets. By the word and not by its end: 厦门路 and 交通路 are streets, 出路 and 马路 are none.
    private static let words = set(
        """
        出路 电路 集成电路 回路 短路 断路 链路 通路 支路 高速公路 马路 铁路 销路 纹路 门路 水路 油路 气路 光路 旁路 陆路 顺路 半路 \
        问路 后路 走路 绕路 退路 去路 来路 小路 大路 新路 老路 心路 迷路 岔路 小街 逛街 上街 步行街 商业街 美食街 人行道 行道 \
        下水道 水道 主干道 干道 管道 隧道 轨道 频道 赛道 味道 跑道 航道 弯道 匝道 便道 巷道 小道 地道 河道 街巷 小巷 里弄 知道 报道 \
        难道 说道 一道 这道 那道
        """)
    private static let noStreetEndsIn = [
        "思路", "套路", "线路", "网路", "道路", "之路", "的路", "段路", "弯路", "老路", "高速路", "渠道", "通道", "车道", "邪道", "康庄大道", "阳关道",
        "网红街",
    ]
    /// Streets only with a name before them: 天目山路, 高新一路, 人民大街, 世纪大道, 沪太公路, 转塘街道.
    private static let needsName = set("山路 一路 大街 大道 公路 街道")
    private static let notNames = set("沿着 顺着 乡间 这个 那个 第一 第二 第三 网络 小区 社区 园区 景区")
    /// What leads to an address in a sentence and is no part of it.
    private static let leads = set("从 去 到 到了 在 往 走 走到 寄 寄到 送 送到 位于 住 住在")
    private static let beforeStreet = CharacterSet.whitespaces.union(CharacterSet(charactersIn: "在到|"))
    private static func set(_ words: String) -> Set<String> { Set(words.split(separator: " ").map(String.init)) }

    /// `isArriving`: the text goes on at its end. What may still be part of an address there is no link yet.
    static func find(in text: String, isArriving: Bool = false) -> [ChatFoundLink] {
        guard text.utf8.contains(where: { (0x30...0x39).contains($0) }) else { return [] }
        let ns = text as NSString
        let all = NSRange(location: 0, length: ns.length)
        var found: [ChatFoundLink] = []
        for (pattern, isChinese) in [(chinese, true), (western, false)] {
            // Where the last one of this kind ended.
            var last = 0
            for street in pattern.matches(in: text, range: all).map(\.range) where street.location >= last {
                guard
                    let window = window(
                        around: street, in: ns, from: last, isChinese: isChinese, isArriving: isArriving),
                    let place = read(
                        ns.substring(with: window),
                        street: NSRange(location: street.location - window.location, length: street.length),
                        isChinese: isChinese)
                else { continue }
                let range = NSRange(location: window.location + place.location, length: place.length)
                last = NSMaxRange(range)
                guard let url = ChatMapLinks.url(showing: ns.substring(with: range)) else { continue }
                found.append(ChatFoundLink(range: range, url: url))
            }
        }
        return found
    }

    /// The words an address may take, or nil while the text is being written and they are not all there: what is found in
    /// them then is final.
    private static func window(
        around street: NSRange, in text: NSString, from first: Int, isChinese: Bool, isArriving: Bool
    ) -> NSRange? {
        func isBound(_ index: Int) -> Bool {
            Unicode.Scalar(text.character(at: index)).map(bounds.contains) ?? false
                || isChinese && text.character(at: index) == 0x2C
        }
        var (start, end) = (street.location, NSMaxRange(street))
        while isChinese, start > max(first, street.location - before), !isBound(start - 1) { start -= 1 }
        let limit = NSMaxRange(street) + (isChinese ? after : westernAfter)
        while end < min(text.length, limit), !isBound(end) { end += 1 }
        if isArriving, end == text.length { return nil }
        let window = text.rangeOfComposedCharacterSequences(for: NSRange(location: start, length: end - start))
        guard isChinese else { return window }
        let numberEnd = NSMaxRange(street)
        let rest = NSRange(location: numberEnd, length: NSMaxRange(window) - numberEnd)
        // Of "从文三路131号走到龙井路1号" the detector makes one address, and of "龙井路1号0571-55550123" it takes the 0571.
        let hasNext = chinese.firstMatch(in: text as String, range: rest) != nil
        let phone = text.range(of: "[0-9](?:[ -]?[0-9]){6,}", options: .regularExpression, range: rest)
        let isCut = hasNext || phone.location != NSNotFound
        return NSRange(location: window.location, length: (isCut ? numberEnd : NSMaxRange(window)) - window.location)
    }

    /// The address in these few words that has this street and number. Asked once for the same words.
    private static func read(_ words: String, street: NSRange, isChinese: Bool) -> NSRange? {
        known.value(for: "\(street.location) \(words)") {
            if let place = detect(words, street: street, isChinese: isChinese) { return place }
            // Of "应该寄到秋涛路 166 号" and "餐厅 文三路131号" the detector finds nothing, of what comes after the 到 and the
            // space it does.
            let ns = words as NSString
            let lead = ns.rangeOfCharacter(
                from: beforeStreet, options: .backwards,
                range: NSRange(location: 0, length: street.location))
            guard isChinese, lead.location != NSNotFound else { return nil }
            let skipped = NSMaxRange(lead)
            var place = detect(
                ns.substring(from: skipped),
                street: NSRange(location: street.location - skipped, length: street.length), isChinese: true)
            place?.location += skipped
            return place
        }
    }

    private static let known = ChatFoundCache<NSRange?>()

    private static func detect(_ words: String, street: NSRange, isChinese: Bool) -> NSRange? {
        let ns = words as NSString
        let matches = detector?.matches(in: words, range: NSRange(location: 0, length: ns.length)) ?? []
        guard let match = matches.first(where: { NSIntersectionRange($0.range, street).length == street.length }),
            match.addressComponents?[.street] != nil
        else { return nil }
        guard isChinese else { return match.addressComponents?[.city] == nil ? nil : match.range }
        var place = match.range
        var name = tokens(ns, in: NSRange(location: place.location, length: street.location + 1 - place.location))
        // "去文三路131号", "新店开在东大街12号": the street begins after that.
        if let lead = name.lastIndex(where: { leads.contains($0.word) }),
            name[(lead + 1)...].map(\.word).joined().count > 2
        {
            name.removeFirst(lead + 1)
            place = NSRange(location: name[0].at, length: NSMaxRange(place) - name[0].at)
        }
        guard isStreet(name.map(\.word)) else { return nil }
        // The detector stops in the middle of "3 层".
        let rest = ns.substring(from: NSMaxRange(place))
        if let more = rest.prefixMatch(of: /\x20?(?:层|楼|室|座|幢|栋|单元)/), ns.substring(with: place).last?.isNumber == true
        {
            place.length += (String(more.0) as NSString).length
        }
        return place
    }

    /// Whether the words before a number name a street.
    private static func isStreet(_ tokens: [String]) -> Bool {
        guard var end = tokens.last, tokens.joined().count > 2 else { return false }
        let name = tokens.joined()
        if name.contains("条") || noStreetEndsIn.contains(where: name.hasSuffix) { return false }
        var before = tokens.dropLast()
        // Of a word it does not know it makes two: 光, 路.
        if end.count == 1, let last = before.last {
            if notNames.contains(last) { return false }
            if last.count == 1 { end = before.removeLast() + end }
        }
        if needsName.contains(end) {
            // Of a name it does not know it makes single letters: 福田区, 福, 华, 一路. A district says that it is one.
            let hasDistrict = before.contains { $0.count > 2 && "区县镇".contains($0.last ?? " ") }
            return hasDistrict || before.last.map { $0.count > 1 && !notNames.contains($0) } ?? false
        }
        return !words.contains(end)
    }

    /// The words, and where each begins.
    private static func tokens(_ text: NSString, in range: NSRange) -> [(word: String, at: Int)] {
        let tokenizer = CFStringTokenizerCreate(
            nil, text, CFRange(location: range.location, length: range.length), kCFStringTokenizerUnitWord,
            Locale(identifier: "zh-Hans") as CFLocale)
        var out: [(word: String, at: Int)] = []
        while !CFStringTokenizerAdvanceToNextToken(tokenizer).isEmpty {
            let token = CFStringTokenizerGetCurrentTokenRange(tokenizer)
            out.append((text.substring(with: NSRange(location: token.location, length: token.length)), token.location))
        }
        return out
    }
}
