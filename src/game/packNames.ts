/**
 * Pack kinds and the names of every pack (basic / Trending / Viral), kept apart from shop.ts so the
 * event actions (a free pack) can name a pack without importing the whole shop.
 */
/** Balatro's packs: Celestial (category: Boost). (Friend Requests, Edit and Hashtag packs were removed with the old
 * friends and items on 2026-12-15) */
export type PackKindId = 'category';

export const PACK_KIND_INFO: { kind: PackKindId; name: string; icon: string }[] = [
  // post upgrades (Balatro's planets): level up a category's Seen and Like
  { kind: 'category', name: 'Boost Pack', icon: '⬆️' },
];

/** Pack id → name: `category` = Boost Pack, `category-trending` = Trending Boost Pack… */
export const PACK_NAMES: Record<string, string> = Object.fromEntries(
  PACK_KIND_INFO.flatMap(({ kind, name }) => [
    [kind, name],
    [`${kind}-trending`, `Trending ${name}`],
    [`${kind}-viral`, `Viral ${name}`],
  ]),
);
