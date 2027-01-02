import Foundation
import Testing
import UIKit

@testable import Gooko

/// The composer gets higher or lower under a card that stands on it.
extension ChatDockTests {
    /// What waits as the person presses Stop, and is back in the composer then.
    enum Waiting: CaseIterable {
        case oneText, twoTexts, withPicture, manyLines

        var messages: [QueuedMessage] {
            switch self {
            case .oneText: [message("q0", "The first")]
            case .twoTexts: [message("q0", "The first"), message("q1", "The second")]
            case .withPicture: [message("q0", "The first", files: [picture]), message("q1", "The second")]
            case .manyLines: [message("q0", "One\ntwo\nthree\nfour"), message("q1", "The second")]
            }
        }

        private var picture: FileObject {
            FileObject(id: String(repeating: "a", count: 64), name: "a.jpg", mediaType: "image/jpeg", size: 10)
        }

        private func message(_ id: String, _ text: String, files: [FileObject] = []) -> QueuedMessage {
            QueuedMessage(id: id, mode: "follow_up", text: text, files: files, ownWords: true)
        }
    }

    // The card stood where the composer would end before that had begun to grow: over the messages, with nothing under it.
    @Test(
        "Stop gives back what waits: its card goes where it is, and the composer grows into its place",
        arguments: Waiting.allCases, [false, true])
    func givenBack(_ waiting: Waiting, typing: Bool) async throws {
        // The pill of a command stands on the card, and stays; not while the keyboard is up.
        let lab = try await DockLab(jobs: 1, isInRealTime: true)
        defer { lab.close() }
        lab.wait(waiting.messages)
        await lab.rest(typing: typing)
        await lab.watch {
            lab.wait(0)
            lab.app.takeBack(waiting.messages, conversation: "s-1")
        } until: { first, now in
            now.queue == nil && (waiting == .oneText || now.card.height - first.card.height > 15)
        }
        let (first, last) = (try #require(lab.frames.first), try #require(lab.frames.last))
        let card = try #require(first.queue, "they wait")
        #expect(last.queue == nil, "none waits any more")
        #expect((first.bar == nil) == typing && (last.bar == nil) == typing, "a command runs")
        #expect(waiting == .oneText || last.card.height - first.card.height > 15, "the composer grows")
        let moving = lab.frames.drop { $0 == first }
        #expect(moving.filter { $0.queue != nil }.count > 2, "it is looked at on its way")
        let way: CGFloat = last.end < first.end ? -1 : 1
        var before = first
        for (index, frame) in lab.frames.enumerated() {
            if let now = frame.queue {
                #expect(abs(now.minY - card.minY) <= 1, "frame \(index): the card is \(now.minY - card.minY)pt off")
            }
            if let from = first.bar?.y, let to = last.bar?.y {
                let now = try #require(frame.bar, "frame \(index)").y
                #expect(
                    now >= min(from, to) - 1.5 && now <= max(from, to) + 1.5, "frame \(index): the pill is at \(now)pt")
            }
            #expect(abs(frame.card.maxY - first.card.maxY) <= 1, "frame \(index): the composer leaves its place")
            #expect((frame.end - before.end) * way >= -1, "frame \(index): the messages turn back")
            before = frame
        }
    }

    enum Growing: CaseIterable { case picture, quote, lines }

    // `joins`: what is in the composer goes into the queue, or is taken back out of it. The card set its height an update
    // after its rows had changed, without the animation: it leapt over the last line.
    @Test(
        "The composer grows and closes under a card that stays: it is on its edge in every frame, and over no message",
        arguments: Growing.allCases, [false, true])
    func cardStays(_ what: Growing, joins: Bool) async throws {
        let lab = try await DockLab(jobs: 0, queue: 2, isInRealTime: true)
        defer { lab.close() }
        let store = lab.app.draftStore
        let item = StagedAttachment(name: "a.jpg", previewImage: nil, byteSize: 10)
        for grows in [true, false] {
            await lab.watch {
                if joins { lab.wait(grows ? 1 : 2) }
                switch what {
                case .picture: store.setAttachments(grows ? [item] : [], for: "s-1")
                case .quote: store.setQuote(grows ? MessageQuote(text: "A passage") : nil, for: "s-1")
                case .lines: store.setText(grows ? "one\ntwo\nthree\nfour" : "", for: "s-1")
                }
            } until: { first, now in
                abs(now.card.height - first.card.height) > 15
            }
            let (first, last) = (try #require(lab.frames.first), try #require(lab.frames.last))
            let (from, to) = (try #require(first.queue), try #require(last.queue))
            let gap = first.card.minY - from.maxY
            #expect(abs(last.card.height - first.card.height) > 15, "the composer changes")
            #expect((abs(to.height - from.height) > 15) == joins, "the card changes")
            let heights = Set(lab.frames.map(\.card.height)).subtracting([first.card.height, last.card.height])
            #expect(heights.count > 2, "it is looked at on its way")
            for (index, frame) in lab.frames.enumerated() {
                let now = try #require(frame.queue, "\(grows), frame \(index)")
                let off = frame.card.minY - now.maxY - gap
                #expect(abs(off) <= 1.5, "\(grows), frame \(index): the card is \(off)pt off the composer")
                #expect(
                    now.minY >= min(from.minY, to.minY) - 1.5 && now.minY <= max(from.minY, to.minY) + 1.5,
                    "\(grows), frame \(index): the card leaps, \(from.minY) to \(to.minY) by \(now.minY)")
                #expect(
                    frame.end <= now.minY,
                    "\(grows), frame \(index): the card is over \(frame.end - now.minY)pt of text")
            }
        }
    }
}
