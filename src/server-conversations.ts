// The list of conversations, told to each connected app: whole in its `welcome`, then whenever a row changes. A turn
// changes its own row several times and every row weighs the same, so an app gets only the rows that are not as it was
// told them, and nothing when none is. The list goes whole when a conversation came, went or moved, and to an app from
// before protocol 19.
import type { ConversationInfo } from "./protocol.ts";

interface ListClient {
  readonly userId: string;
  readonly protocol?: number;
}

export interface ConversationLists<Socket> {
  /** What this app's `welcome` lists: `changed` goes on from it. */
  first(socket: Socket, conversations: readonly ConversationInfo[]): void;
  changed(conversations: readonly ConversationInfo[]): void;
}

type Rows = ReadonlyMap<string, string>;

const rowsOf = (conversations: readonly ConversationInfo[]): Rows => new Map(conversations.map((one) => [one.id, JSON.stringify(one)]));

const payload = (t: "conversations" | "conversations_changed", rows: Iterable<string>) => `{"t":"${t}","conversations":[${[...rows].join(",")}]}`;

export function conversationLists<Socket extends object>(deps: {
  readonly live: ReadonlyMap<Socket, ListClient>;
  readonly send: (socket: Socket, payload: string) => void;
}): ConversationLists<Socket> {
  const told = new WeakMap<Socket, Rows>();
  return {
    first(socket, conversations) {
      told.set(socket, rowsOf(conversations));
    },
    changed(conversations) {
      const byUser = new Map<string, Rows>();
      for (const [socket, { userId, protocol = 0 }] of deps.live) {
        const rows = byUser.get(userId) ?? rowsOf(conversations.filter((one) => one.userId === userId));
        byUser.set(userId, rows);
        const before = told.get(socket) ?? new Map();
        const ids = [...before.keys()];
        const sameList = rows.size === ids.length && [...rows.keys()].every((id, at) => id === ids[at]);
        const news = [...rows].flatMap(([id, row]) => (before.get(id) === row ? [] : [row]));
        if (sameList && news.length === 0) continue;
        told.set(socket, rows);
        deps.send(socket, sameList && protocol >= 19 ? payload("conversations_changed", news) : payload("conversations", rows.values()));
      }
    },
  };
}
