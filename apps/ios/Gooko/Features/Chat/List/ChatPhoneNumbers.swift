import Foundation

/// Phone numbers in a message, as links that call them.
///
/// The system finds them (`NSDataDetector`), and how a number is written is left to it. But it was made for letters and
/// mails: in what an assistant writes it also takes the id of a CI run, "10000-20000", a card's 16 digits or the 200 of
/// "call 200 times" for one. So of what it finds, only what has the shape of a whole number is a link (`isWhole`).
enum ChatPhoneNumbers {
    /// Safe on any thread, as every `NSRegularExpression` is.
    private static let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.phoneNumber.rawValue)

    /// The only short numbers that are links: after "call" or 打 the system takes any.
    private static let emergency: Set<String> = ["110", "112", "119", "120", "122", "911", "999"]

    /// Where there are digits enough for a number. Only there the detector is asked, about the words around them: it
    /// takes some 70 µs for a sentence and milliseconds for a long paragraph, and a reply that is being written is read
    /// again with every few letters.
    private static let enoughDigits = try! NSRegularExpression(
        pattern: "[0-9](?:[" + separators + "]{0,3}[0-9]){9,}"
            + "|(?<![0-9])(?:" + emergency.sorted().joined(separator: "|") + ")(?![0-9])")
    /// Between the digits of a number, as in a pattern.
    private static let separators = #" \x{A0}\-\x{2010}\x{2011}\x{2013}.()（）"#

    /// What the detector reads around the digits: the word before them, "+86 (" and an extension. Never past these marks,
    /// for of "A、B" it finds only B.
    private static let room = 24
    private static let slash: unichar = 0x2F
    private static let bounds = CharacterSet.newlines.union(CharacterSet(charactersIn: "\t、，。；"))

    /// `isArriving`: the text goes on at its end. A number there is no link until what comes after it shows that it is
    /// whole: an order's number begins like a phone's.
    static func find(in text: String, isArriving: Bool = false) -> [ChatFoundLink] {
        guard text.utf8.lazy.filter({ (0x30...0x39).contains($0) }).prefix(3).count == 3 else { return [] }
        let ns = text as NSString
        var found: [ChatFoundLink] = []
        for digits in enoughDigits.matches(in: text, range: NSRange(location: 0, length: ns.length)).map(\.range) {
            let last = found.last.map { NSMaxRange($0.range) } ?? 0
            // "A/B" are two numbers as well, but a path ("runs/…") has none.
            let isSecond = last > 0 && digits.location == last + 1 && ns.character(at: last) == slash
            let window = window(around: digits, in: ns, from: isSecond ? digits.location : 0)
            for number in read(ns.substring(with: window)) {
                let place = NSRange(location: window.location + number.place.location, length: number.place.length)
                guard NSIntersectionRange(place, digits).length > 0, place.location >= last else { continue }
                // Without its extension while that is being written, or when it is none ("转 802-7").
                let readings = [(length: place.length, url: number.url), number.withoutExtension].compactMap(\.self)
                for (length, url) in readings {
                    let range = NSRange(location: place.location, length: length)
                    guard let url, !(isArriving && mayGoOn(ns, from: NSMaxRange(range))) else { continue }
                    found.append(ChatFoundLink(range: range, url: url))
                    break
                }
            }
        }
        return found
    }

    private struct Number {
        let place: NSRange
        /// nil: its extension cannot be dialed.
        let url: URL?
        /// Of one that has an extension.
        let withoutExtension: (length: Int, url: URL?)?
    }

    /// The whole numbers the detector finds in these few words. Asked once for the same words.
    private static func read(_ words: String) -> [Number] {
        if let known = known.object(forKey: words as NSString) { return known.numbers }
        let matches =
            detector?.matches(in: words, range: NSRange(location: 0, length: (words as NSString).length)) ?? []
        let numbers = matches.compactMap { match -> Number? in
            guard let written = match.phoneNumber else { return nil }
            let number = String(written.prefix { $0 != ";" })
            guard isWhole(number) else { return nil }
            return Number(
                place: match.range, url: url(calling: written),
                withoutExtension: number == written
                    ? nil : (length(of: number, in: words as NSString, at: match.range), url(calling: number)))
        }
        known.setObject(Numbers(numbers), forKey: words as NSString)
        return numbers
    }

    /// How much of the words at `place` the digits of `number` take, with the bracket they end in.
    private static func length(of number: String, in words: NSString, at place: NSRange) -> Int {
        var left = number.count { ("0"..."9").contains($0) }
        var end = place.location
        while left > 0, end < NSMaxRange(place) {
            if isDigit(words.character(at: end)) { left -= 1 }
            end += 1
        }
        let brackets: [unichar] = [0x29, 0xFF09]
        if end < NSMaxRange(place), brackets.contains(words.character(at: end)) { end += 1 }
        return end - place.location
    }

    private static func isDigit(_ character: unichar) -> Bool { (0x30...0x39).contains(character) }

    private final class Numbers {
        let numbers: [Number]
        init(_ numbers: [Number]) { self.numbers = numbers }
    }

    /// An `NSCache` is safe on any thread.
    private nonisolated(unsafe) static let known: NSCache<NSString, Numbers> = {
        let cache = NSCache<NSString, Numbers>()
        cache.countLimit = 512
        return cache
    }()

    private static func window(around digits: NSRange, in text: NSString, from first: Int) -> NSRange {
        func isBound(_ index: Int) -> Bool {
            Unicode.Scalar(text.character(at: index)).map(bounds.contains) ?? false
        }
        var (start, end) = (digits.location, NSMaxRange(digits))
        while start > max(first, digits.location - room), !isBound(start - 1) { start -= 1 }
        if digits.length == 3 {
            // On a phone without Chinese among its languages the detector does not see the 打 in 急救打 120.
            let call = text.range(
                of: "打", options: .backwards, range: NSRange(location: start, length: digits.location - start))
            if call.location != NSNotFound { start = call.location }
        }
        let hasNext = end + 1 < text.length && text.character(at: end) == slash && isDigit(text.character(at: end + 1))
        while !hasNext, end < min(text.length, NSMaxRange(digits) + room), !isBound(end) { end += 1 }
        // Never half an extension.
        while end < text.length, isDigit(text.character(at: end)) { end += 1 }
        return text.rangeOfComposedCharacterSequences(for: NSRange(location: start, length: end - start))
    }

    /// Nothing after a number yet but what could be in one.
    private static func mayGoOn(_ text: NSString, from end: Int) -> Bool {
        (end..<text.length).allSatisfy { mayBeInNumber.contains(Unicode.Scalar(text.character(at: $0)) ?? "a") }
    }

    private static let mayBeInNumber = CharacterSet(charactersIn: " "..."~").subtracting(.letters).union(
        CharacterSet(charactersIn: "\u{A0}\u{2010}\u{2011}\u{2013}（）"))

    /// Whether a number the system found can be called as it is, and is no id, amount, range or list of numbers.
    private static func isWhole(_ number: String) -> Bool {
        let groups = number.split { !("0"..."9").contains($0) }.map(String.init)
        let digits = groups.joined()
        if emergency.contains(digits) { return true }
        // With its area code; the longest there is has 15.
        guard (10...15).contains(digits.count) else { return false }
        // One point is that of a decimal.
        if groups.count == 2, number.contains(".") { return false }
        // A mobile number of mainland China and one that is free to call there: also in one run, as they are written.
        if digits.wholeMatch(of: /1[3-9][0-9]{9}|[48]00[0-9]{7}/) != nil { return true }
        if number.hasPrefix("+") { return true }
        guard groups.count > 1 else { return false }
        if digits.hasPrefix("0"), groups[0].count > 1 { return true }
        // A short code first, then longer groups, not all of three as in 1 234 567 890.
        return groups[0].count <= 3 && groups.dropFirst().allSatisfy { $0.count >= 3 }
            && groups.dropFirst().contains { $0.count > 3 }
    }

    /// The link that calls a number, or nil when there is more in it than a number and an extension: `*` and `#` are
    /// orders to the network, as forwarding all calls is. Its groups stay apart, for the menu and the clipboard.
    /// An extension goes after a `;`, as the system writes it: the phone waits for the call to be answered, then dials it
    /// on a tap. The `;ext=` of RFC 3966 it does not read.
    static func url(calling number: String) -> URL? {
        guard
            let parts = number.wholeMatch(
                of: /\s*(\+?)([0-9\s.()\-\u{2010}\u{2011}\u{2013}]+)(?:;(?:ext=)?([0-9]{1,8}))?/)
        else { return nil }
        let groups = parts.2.split { !("0"..."9").contains($0) }
        guard (3...15).contains(groups.joined().count) else { return nil }
        return URL(string: "tel:" + parts.1 + groups.joined(separator: "-") + (parts.3.map { ";" + $0 } ?? ""))
    }

    /// What a `tel:` link calls, decoded; nil for any other.
    static func number(from url: URL) -> String? {
        guard url.scheme?.lowercased() == "tel" else { return nil }
        let address = url.absoluteString.dropFirst("tel:".count)
        return (address.hasPrefix("//") ? address.dropFirst(2) : address).removingPercentEncoding
    }
}
