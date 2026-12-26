/** A personality being written, and the text it was begun from. */
export interface SoulDraft {
  readonly before: string;
  readonly text: string;
}

/** By conversation: another assistant or a narrower window in between loses nothing. */
export const soulDrafts = new Map<string, SoulDraft>();
