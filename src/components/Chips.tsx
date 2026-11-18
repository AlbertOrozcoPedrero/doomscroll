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
  detail: { color: '#fff', fontSize: 13, marginTop: 2 },
  gain: { color: '#ffd23f', fontWeight: '900', fontSize: 13 },
  sign: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  signH: { position: 'absolute', width: 11, height: 2.6, borderRadius: 1.5, backgroundColor: '#fff' },
  signV: { position: 'absolute', width: 2.6, height: 11, borderRadius: 1.5, backgroundColor: '#fff' },
  from: { color: 'rgba(255,255,255,0.55)', fontWeight: '700' },
  arrow: { color: 'rgba(255,255,255,0.55)', fontWeight: '900' },
  to: { fontWeight: '900' },
});

/** 👀 See / ❤️ Like, boxed like categories and tags. */
export function ActionChip({ action, small }: { action: 'see' | 'like'; small?: boolean }) {
  const see = action === 'see';
  return (
    <View style={[styles.chip, { borderColor: see ? '#8ab4ff' : '#ff6b9a', backgroundColor: see ? '#8ab4ff22' : '#ff6b9a22' }, small && styles.small]}>
      <Text style={[styles.text, { color: see ? '#8ab4ff' : '#ff8fb1' }, small && styles.smallText]}>{see ? '👀 See' : '❤️ Like'}</Text>
    </View>
  );
}

/** Green + / red − badge for "show more / less". */
export function SignBadge({ dir }: { dir: 1 | -1 }) {
  return (
    <View style={[styles.sign, { backgroundColor: dir > 0 ? '#2fbf71' : '#ff4d4d' }]}>
      {/* drawn, not a glyph, so it's perfectly centred on every platform */}
      <View style={styles.signH} />
      {dir > 0 && <View style={styles.signV} />}
    </View>
  );
}

/** Title for a shop offer / pack card, with categories and tags boxed like everywhere else. */
export function ChoiceTitle({ kind, keyId, fallback, level }: { kind: string; keyId: string; fallback: string; level?: number }) {
  if (kind === 'feed') {
    const [type, dir] = keyId.split(':') as [TypeId, string];
    return (
      <View style={styles.inline}>
        <SignBadge dir={dir === '1' ? 1 : -1} />
        <TypeChip type={type} />
      </View>
    );
  }
  if (kind === 'perk') {
    const [tag, act] = keyId.split(':');
    return (
      <View style={styles.inline}>
        <ActionChip action={act === 'like' ? 'like' : 'see'} />
        <TagChip tag={tag as TagId} />
        {level !== undefined && <Text style={styles.title}>Lv {level}</Text>}
      </View>
    );
  }
  return <Text style={styles.title}>{fallback}</Text>;
}

/** Description for a shop offer / pack card. */
export function ChoiceDetail({
  kind,
  keyId,
  fallback,
  step,
  seeAmount,
  likeAmount,
  change,
}: {
  kind: string;
  keyId: string;
  fallback: string;
  step: number;
  seeAmount: number;
  likeAmount: number;
  /** "now → after" (shop). Without it, the plain effect is shown (pack cards from old code paths). */
  change?: { from: string; to: string } | null;
}) {
  if (change) {
    const good = kind !== 'feed' || keyId.endsWith(':1');
    const toColor = kind === 'phone' ? '#fff' : good ? '#3ddc84' : '#ff5c5c';
    const lead = kind === 'feed' ? 'Frequency ' : '';
    const tail = kind === 'perk' ? (keyId.endsWith(':like') ? ' 🧠 per like' : ' 🧠 per view') : '';
    return (
      <Text style={styles.detail}>
        {lead}
        <Text style={styles.from}>{change.from}</Text>
        <Text style={styles.arrow}> → </Text>
        <Text style={[styles.to, { color: toColor }]}>{change.to}</Text>
        {tail}
      </Text>
    );
  }
  if (kind === 'feed') {
    const more = keyId.endsWith(':1');
    const pct = more ? Math.round((step - 1) * 100) : Math.round((1 - 1 / step) * 100);
    return (
      <Text style={styles.detail}>
        Frequency <Text style={{ color: more ? '#3ddc84' : '#ff5c5c', fontWeight: '900' }}>{`${more ? '+' : '−'}${pct}%`}</Text>
      </Text>
    );
  }
  if (kind === 'perk') {
    const action = keyId.endsWith(':like') ? 'like' : 'see';
    return (
      <Text style={styles.detail}>
        <Text style={styles.gain}>+{action === 'see' ? seeAmount : likeAmount} 🧠</Text> per {action === 'see' ? 'view' : 'like'}
      </Text>
    );
  }
  return <Text style={styles.detail}>{fallback}</Text>;
}
