// A result card's preview goes once the reply to it is there, which says it. Desktop does the same (`isAnswered` in
// `Conversation.tsx`).

extension ChatRow {
    /// Sets `answered` once the rows are known.
    static func markAnswered(_ rows: inout [ChatRow]) {
        var answered = false
        for index in rows.indices.reversed() {
            switch rows[index].kind {
            case .user:
                answered = false
            case .assistant(let segments, _, let stop, _, let streaming, _, _, _):
                let endsInText = if case .text = segments.last { true } else { false }
                answered =
                    rows[index].settled && !streaming && stop == nil && endsInText
                    && !MessageParser.isCut(segments: segments, stop: stop, streaming: false)
            case .runResultCards:
                rows[index].answered = answered
            default:
                break
            }
        }
    }
}
