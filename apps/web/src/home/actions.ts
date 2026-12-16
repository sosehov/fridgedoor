import type { FeedItem, Receipt } from '@fridgedoor/shared';

/** What the parent can do from the home screen. The app saves each one, then reloads. */
export interface HomeActions {
  setDone: (item: FeedItem, done: boolean) => void;
  /** Optional fees only. */
  setSkipped: (item: FeedItem, skipped: boolean) => void;
  /** Demo mode: always succeeds, no card involved. Rejects if the server refuses. */
  pay: (item: FeedItem, options: Record<string, string>) => Promise<Receipt>;
}
