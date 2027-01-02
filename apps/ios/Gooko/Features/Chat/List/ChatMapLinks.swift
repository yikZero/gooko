import Foundation

/// Links that show a place on a map: an address found in a message, and what an assistant writes for Amap or Apple Maps.
///
/// They show it and do nothing else. A route, or a navigation that begins by itself, becomes its destination, and what
/// a link has besides the place is dropped.
enum ChatMapLinks {
    private static let amap = "iosamap"
    private static let amapWeb = "uri.amap.com"
    private static let apple = "maps.apple.com"

    /// Of an Apple Maps link, what says which place is shown, and how.
    private static let appleNames = ["q", "query", "address", "name"]
    private static let applePoints = ["coordinate", "ll", "center"]
    private static let applePlace = Set(appleNames + applePoints + ["place-id", "auid"])
    private static let appleView: Set = ["sll", "near", "span", "z", "t", "map"]

    /// The link an address in a message gets. Which app opens it is settled at the tap (`destination`), as Amap can be
    /// installed or removed while the message is on screen.
    static func url(showing address: String) -> URL? { amapURL(name: address, point: nil) }

    static func isMap(_ url: URL) -> Bool {
        switch url.scheme?.lowercased() {
        case amap, "maps": true
        // Amap's web page of a place is a page as any other; the one of a route starts the app.
        case "http", "https":
            host(of: url) == apple || (host(of: url) == amapWeb && isPath("navigation", of: url))
        default: false
        }
    }

    /// A map link without all that does not show its place; nil when it has none. The same again for what it returns.
    static func showing(_ url: URL) -> URL? {
        let values = values(of: url)
        if url.scheme?.lowercased() == amap {
            return amapURL(
                name: ["name", "poiname", "dname", "keywords"].lazy.compactMap { values[$0] }.first,
                point: Point(
                    values["lat"] ?? values["dlat"], values["lon"] ?? values["dlon"], isGPS: values["dev"] == "1"))
        }
        if host(of: url) == amapWeb {
            // "120.1,30.2,name"
            let to = (values["to"] ?? "").split(separator: ",", maxSplits: 2, omittingEmptySubsequences: false)
                .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            guard to.count > 1 else { return nil }
            return amapURL(
                name: to.count > 2 && !to[2].isEmpty ? to[2] : nil,
                point: Point(to[1], to[0], isGPS: values["coordinate"]?.lowercased() == "wgs84"))
        }
        if let destination = values["daddr"] ?? values["destination"] {
            return link("https", apple, path: "/", [("q", destination)])
        }
        let isRoute = isPath("directions", of: url) || host(of: url) == "directions"
        if isRoute, applePlace.isDisjoint(with: values.keys) { return nil }
        let shown = values.filter { applePlace.contains($0.key) || appleView.contains($0.key) }
        return link(
            "https", apple, path: isRoute || host(of: url) != apple ? "/" : url.path, shown.sorted { $0.key < $1.key })
    }

    /// What a tap opens: an Amap link in Apple Maps when Amap is not installed.
    static func destination(of url: URL, canOpen: (URL) -> Bool) -> URL? {
        guard url.scheme?.lowercased() == amap else { return url }
        let values = values(of: url)
        let name = values["name"] ?? values["poiname"]
        let point = Point(values["lat"], values["lon"], isGPS: values["dev"] == "1")
        let searched = point == nil ? name.map(withoutRoom) : name
        if let amap = amapURL(name: searched, point: point), canOpen(amap) { return amap }
        if let point {
            return link(
                "https", apple, path: "/place",
                [("coordinate", "\(point.latitude),\(point.longitude)")] + (name.map { [("name", $0)] } ?? []))
        }
        return searched.flatMap { link("https", apple, path: "/search", [("query", $0)]) }
    }

    /// The address or the name a map link shows, else where it is; nil when it says neither.
    static func name(from url: URL) -> String? {
        guard isMap(url) else { return nil }
        let values = values(of: url)
        if let name = (["poiname"] + appleNames + applePoints).lazy.compactMap({ values[$0] }).first { return name }
        return Point(values["lat"], values["lon"], isGPS: false).map { "\($0.latitude),\($0.longitude)" }
    }

    /// Amap has one search by words, made for the names of places. A building has one, a floor or a room has none.
    /// 第一楼 is a name, 一楼 a floor.
    private static func withoutRoom(_ address: String) -> String {
        let place = address.replacingOccurrences(
            of: #"(?:\s*(?:负|地下|(?<![A-Za-z])[A-Za-z])?(?<![第0-9一二三四五六七八九十])[0-9一二三四五六七八九十]+\s?(?:单元|层|楼|室|房))+\s*$"#,
            with: "", options: .regularExpression)
        return place.isEmpty ? address : place
    }

    private struct Point {
        let latitude: Double
        let longitude: Double
        /// Not yet moved the way maps of China are.
        let isGPS: Bool

        init?(_ latitude: String?, _ longitude: String?, isGPS: Bool) {
            guard let latitude = latitude.flatMap(Double.init), (-90...90).contains(latitude),
                let longitude = longitude.flatMap(Double.init), (-180...180).contains(longitude)
            else { return nil }
            (self.latitude, self.longitude, self.isGPS) = (latitude, longitude, isGPS)
        }
    }

    private static func amapURL(name: String?, point: Point?) -> URL? {
        let source = ("sourceApplication", "Gooko")
        if let point {
            return link(
                amap, "viewMap", path: "",
                [source] + (name.map { [("poiname", $0)] } ?? []) + [
                    ("lat", "\(point.latitude)"), ("lon", "\(point.longitude)"), ("dev", point.isGPS ? "1" : "0"),
                ])
        }
        return name.flatMap { link(amap, "poi", path: "", [source, ("name", $0), ("dev", "0")]) }
    }

    private static func link(_ scheme: String, _ host: String, path: String, _ values: [(String, String)]) -> URL? {
        var parts = URLComponents()
        (parts.scheme, parts.host, parts.path) = (scheme, host, path)
        if !values.isEmpty { parts.queryItems = values.map { URLQueryItem(name: $0.0, value: $0.1) } }
        // A plus is a space to some who read it.
        let query = parts.percentEncodedQuery?.replacing("+", with: "%2B")
        parts.percentEncodedQuery = query
        return parts.url
    }

    /// "maps.apple.com." is the same.
    private static func host(of url: URL) -> String {
        (url.host ?? "").lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "."))
    }

    private static func isPath(_ name: String, of url: URL) -> Bool {
        url.pathComponents.contains { $0.lowercased().prefix { $0 != ";" } == name }
    }

    /// Without the empty ones.
    private static func values(of url: URL) -> [String: String] {
        var parts = URLComponents(url: url, resolvingAgainstBaseURL: false)
        let query = parts?.percentEncodedQuery?.replacing("+", with: "%20")
        parts?.percentEncodedQuery = query
        return Dictionary(
            (parts?.queryItems ?? []).compactMap { item in
                guard let value = item.value?.trimmingCharacters(in: .whitespacesAndNewlines), !value.isEmpty else {
                    return nil
                }
                return (item.name.lowercased(), value)
            }, uniquingKeysWith: { first, _ in first })
    }
}
