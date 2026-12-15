/**
 * What a shop card does, drawn (no words): the shop's cards show their name and this; tap one for the text.
 *   post upgrades: the category with +1 · account upgrades: their glyph
 */
import { StyleSheet, Text, View } from 'react-native';
import { Choice } from '../game/shop';
import { parseCategory, GOING_VIRAL } from '../game/shop';
import { TYPE_MAP } from '../game/content';
import { Icon, TypeIcon, UpgradeGlyph } from './Icons';

export function EffectArt({ c, size }: { c: Pick<Choice, 'kind' | 'key' | 'icon'>; size: number }) {
  if (c.kind === 'category') {
    if (c.key === GOING_VIRAL) return <Icon name="flame" size={size * 0.6} color="#ff6a3d" />;
    const t = TYPE_MAP[parseCategory(c.key).type];
    return (
      <View style={[styles.cat, { width: size * 0.62, height: size * 0.62, borderRadius: size * 0.16, backgroundColor: t.colors[0][0] }]}>
        <TypeIcon type={t.id} size={size * 0.36} strokeWidth={2.2} />
        <View style={styles.plus}>
          <Text style={styles.plusText}>+1</Text>
        </View>
      </View>
    );
  }
  return <UpgradeGlyph emoji={c.icon} size={size * 0.55} />;
}

const styles = StyleSheet.create({
  cat: { alignItems: 'center', justifyContent: 'center' },
  plus: { position: 'absolute', right: -8, top: -8, backgroundColor: '#3ddc84', borderRadius: 10, paddingHorizontal: 5, paddingVertical: 1 },
  plusText: { color: '#0c2a19', fontWeight: '900', fontSize: 12 },
});
