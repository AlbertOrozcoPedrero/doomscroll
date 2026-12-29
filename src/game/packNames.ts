/** The shop's pack kinds. */
import { tr } from '../i18n';

/** Balatro's packs: Celestial (category: Boost). (Friend Requests, Edit and Hashtag packs were removed with the old
 * friends and items on 2026-12-15) */
export type PackKindId = 'category';

export const PACK_KIND_INFO: { kind: PackKindId; name: string; icon: string }[] = [
  // post upgrades (Balatro's planets): level up a category's Seen and Like
  { kind: 'category', name: tr('Boost Pack'), icon: '⬆️' },
];
