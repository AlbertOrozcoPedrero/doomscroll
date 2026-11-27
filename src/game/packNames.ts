/**
 * Pack kinds and the names of every pack (basic / Trending / Viral), kept apart from shop.ts so the
 * event actions (a free pack) can name a pack without importing the whole shop.
 */
export type PackKindId = 'friends' | 'phone' | 'category' | 'items' | 'edits' | 'tags';

export const PACK_KIND_INFO: { kind: PackKindId; name: string; icon: string }[] = [
  { kind: 'friends', name: 'Friend Requests', icon: '🫂' },
  { kind: 'phone', name: 'Account Pack', icon: '❤️' },
  // post upgrades (Balatro's planets): level up a category's Seen and Like
  { kind: 'category', name: 'Boost Pack', icon: '⬆️' },
  { kind: 'items', name: 'Item Pack', icon: '🎒' },
  // they change posts of your feed (Balatro's Arcana / Spectral): the pack shows posts to use them on
  { kind: 'edits', name: 'Edit Pack', icon: '🎨' },
  { kind: 'tags', name: 'Hashtag Pack', icon: '#️⃣' },
];

/** Pack id → name: `friends` = Friend Requests, `friends-trending` = Trending Friend Requests… */
export const PACK_NAMES: Record<string, string> = Object.fromEntries(
  PACK_KIND_INFO.flatMap(({ kind, name }) => [
    [kind, name],
    [`${kind}-trending`, `Trending ${name}`],
    [`${kind}-viral`, `Viral ${name}`],
  ]),
);
