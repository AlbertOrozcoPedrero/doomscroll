import { TYPE_MAP } from '../game/content';
import { parseCategory, GOING_VIRAL } from '../game/shop';
import { ShopOffer } from '../game/types';
import { UPGRADES } from '../game/economy';
import { tr } from '../i18n';

/** Card colour per offer kind (matches the pack colours). */
export const KIND_LOOK: Record<ShopOffer['kind'], { from: string; to: string; label: string }> = {
  phone: { from: '#3a5bd9', to: '#1d2770', label: tr('ACCOUNT') },
  category: { from: '#24a878', to: '#0e5446', label: tr('CATEGORY') },
};

/** Short name under the art. */
export function shortName(kind: ShopOffer['kind'], key: string): string {
  if (kind === 'phone') return UPGRADES.find((u) => u.id === key)?.name ?? key;
  if (key === GOING_VIRAL) return tr('Going Viral');
  const { type, action } = parseCategory(key);
  const name = TYPE_MAP[type]?.label ?? type;
  return action === 'post' ? tr`${name} posts` : action === 'see' ? tr`${name} Seen` : tr`${name} Like`;
}
