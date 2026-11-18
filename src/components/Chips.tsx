import { StyleSheet, Text, View } from 'react-native';
import { TAG_MAP, TYPE_MAP } from '../game/content';
import { Combo, ComboMatch, TagId, TypeId } from '../game/types';

/**
 * One visual language for categories and tags. The same boxed chip is used for the
 * post's category, its tags, and anything that refers to them (combos, shop, saved…).
 */

export function TypeChip({ type, small }: { type: TypeId; small?: boolean }) {
  const t = TYPE_MAP[type];
  return (
    <View style={[styles.chip, styles.typeChip, small && styles.small]}>
      <Text style={[styles.text, small && styles.smallText]}>
        {t.icon} {t.label}
      </Text>
    </View>
  );
}

export function TagChip({ tag, small }: { tag: TagId; small?: boolean }) {
  const t = TAG_MAP[tag];
  return (
    <View style={[styles.chip, { borderColor: t.color, backgroundColor: `${t.color}26` }, small && styles.small]}>
      <Text style={[styles.text, { color: t.color }, small && styles.smallText]}>{t.label}</Text>
    </View>
  );
}

export function MatchChip({ match, small }: { match: ComboMatch; small?: boolean }) {
  return match.kind === 'type' ? <TypeChip type={match.id} small={small} /> : <TagChip tag={match.id} small={small} />;
}

/** "If the next post is [🐾 Pets]: dopamine ×2" with the reference boxed. */
export function ComboText({ combo, color = '#fff' }: { combo: Combo; color?: string }) {
  const lead = combo.window === 1 ? 'If the next post is' : `If one of the next ${combo.window} posts is`;
  return (
    <View style={styles.inline}>
      <Text style={[styles.line, { color }]}>{lead}</Text>
      <MatchChip match={combo.match} small />
      <Text style={[styles.line, { color }]}>:</Text>
      <Text style={[styles.line, { color }]}>
        it gives dopamine <Text style={styles.mult}>×{combo.mult}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, alignSelf: 'flex-start' },
  typeChip: { borderColor: 'rgba(255,255,255,0.85)', backgroundColor: 'rgba(0,0,0,0.35)' },
  text: { color: '#fff', fontWeight: '800', fontSize: 13 },
  small: { paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6, borderWidth: 1.2 },
  smallText: { fontSize: 12 },
  inline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 5, rowGap: 3, flexShrink: 1 },
  line: { fontSize: 13, fontWeight: '600' },
  mult: { color: '#ffd23f', fontWeight: '900' },
  title: { color: '#fff', fontWeight: '800', fontSize: 15 },
});

/** Title for a shop offer / pack card, with categories and tags boxed like everywhere else. */
export function ChoiceTitle({ kind, keyId, fallback, level }: { kind: string; keyId: string; fallback: string; level?: number }) {
  if (kind === 'feed') {
    const [type, dir] = keyId.split(':') as [TypeId, string];
    return (
      <View style={styles.inline}>
        <Text style={styles.title}>{dir === '1' ? 'Show more' : 'Show less'}</Text>
        <TypeChip type={type} small />
      </View>
    );
  }
  if (kind === 'perk') {
    return (
      <View style={styles.inline}>
        <TagChip tag={keyId as TagId} small />
        <Text style={styles.title}>fan{level !== undefined ? ` → Lv ${level}` : ''}</Text>
      </View>
    );
  }
  return <Text style={styles.title}>{fallback}</Text>;
}
