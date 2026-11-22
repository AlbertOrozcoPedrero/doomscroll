/**
 * Pack kinds and the names of every pack (basic / Trending / Viral), kept apart from shop.ts so the
 * event actions (a free pack) can name a pack without importing the whole shop.
 */
export type PackKindId = 'friends' | 'phone' | 'feed' | 'category' | 'items';

export const PACK_KIND_INFO: { kind: PackKindId; name: string; icon: string }[] = [
  { kind: 'friends', name: 'Friend Requests', icon: '🫂' },
  { kind: 'phone', name: 'Account Pack', icon: '❤️' },
  { kind: 'feed', name: 'Feed Pack', icon: '🎯' },
  // post upgrades (Balatro's planets): level up a category's Seen, Like and Share
  { kind: 'category', name: 'Boost Pack', icon: '⬆️' },
  { kind: 'items', name: 'Item Pack', icon: '🎒' },
];

/** Pack id → name: `friends` = Friend Requests, `friends-trending` = Trending Friend Requests… */
export const PACK_NAMES: Record<string, string> = Object.fromEntries(
  PACK_KIND_INFO.flatMap(({ kind, name }) => [
    [kind, name],
    [`${kind}-trending`, `Trending ${name}`],
    [`${kind}-viral`, `Viral ${name}`],
  ]),
);
