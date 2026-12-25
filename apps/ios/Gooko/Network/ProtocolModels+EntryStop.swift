import Foundation

// How a turn ended (`EntryStop` in src/protocol.ts)

public enum ModelErrorKind: String, Codable, Sendable, Equatable {
    case quota
    case contextLength = "context_length"
    case rateLimit = "rate_limit"
    case overloaded
    case auth
    case timeout
    case network
    case server
    case rejected
}

public enum EntryStop: Codable, Sendable, Equatable {
    /// `brokenOff`: the turn's calls whose failed result is the stop's doing, by call id (protocol 17).
    case aborted(leakedToolCall: String? = nil, brokenOff: [String]? = nil)
    case length
    /// `loop`: not the provider's error, the model was stuck ("call", "thinking") and its turn was stopped.
    case error(errorKind: ModelErrorKind? = nil, message: String, raw: String, loop: String? = nil)

    private enum CodingKeys: String, CodingKey {
        case kind, leakedToolCall, brokenOff, errorKind, message, raw, loop
    }

    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        let kind = try c.decode(String.self, forKey: .kind)
        switch kind {
        case "aborted":
            self = .aborted(
                leakedToolCall: try c.decodeIfPresent(String.self, forKey: .leakedToolCall),
                brokenOff: try c.decodeIfPresent([String].self, forKey: .brokenOff)
            )
        case "length":
            self = .length
        case "error":
            self = .error(
                errorKind: try c.decodeIfPresent(ModelErrorKind.self, forKey: .errorKind),
                message: try c.decodeIfPresent(String.self, forKey: .message) ?? "",
                raw: try c.decodeIfPresent(String.self, forKey: .raw) ?? "",
                loop: try c.decodeIfPresent(String.self, forKey: .loop)
            )
        default:
            self = .aborted()
        }
    }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        switch self {
        case .aborted(let leakedToolCall, let brokenOff):
            try c.encode("aborted", forKey: .kind)
            try c.encodeIfPresent(leakedToolCall, forKey: .leakedToolCall)
            try c.encodeIfPresent(brokenOff, forKey: .brokenOff)
        case .length:
            try c.encode("length", forKey: .kind)
        case .error(let errorKind, let message, let raw, let loop):
            try c.encode("error", forKey: .kind)
            try c.encodeIfPresent(errorKind, forKey: .errorKind)
            try c.encode(message, forKey: .message)
            try c.encode(raw, forKey: .raw)
            try c.encodeIfPresent(loop, forKey: .loop)
        }
    }
}
