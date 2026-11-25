import { StyleSheet, Text, View } from 'react-native';
import { AppGlyph, Brain, Clout, Icon, ICON_COLOR, IconText, isIconName, TypeIcon } from './Icons';
import { TAG_MAP, TYPE_MAP } from '../game/content';
import { Combo, ComboMatch, PostKind, TagId, TypeId } from '../game/types';
import { colors, RARITY, RarityName } from '../theme';

/**
 * One visual language for categories and tags. The same boxed chip is used for the
 * post's category, its tags, and anything that refers to them (combos, shop, saved…).
 */

/** Category chips are icon-only everywhere; only the post's own category (on the post) shows its name (iconOnly={false}). */
export function TypeChip({ type, small, large, center, iconOnly = true }: { type: TypeId; small?: boolean; large?: boolean; center?: boolean; iconOnly?: boolean }) {
  const t = TYPE_MAP[type];
  if (iconOnly) {
    // compact form for dense places (the effects box): just the category icon in the chip
    return (
      <View style={[styles.chip, styles.typeChip, styles.small, styles.iconChip, center && { alignSelf: 'center' }]} accessibilityLabel={t.label}>
        <TypeIcon type={type} size={13} strokeWidth={2.2} />
      </View>
    );
  }
  return (
    <View style={[styles.chip, styles.typeChip, small && styles.small, large && styles.large, center && { alignSelf: 'center' }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: large ? 5 : 4 }}>
        <TypeIcon type={type} size={large ? 17 : small ? 12 : 14} strokeWidth={2.2} />
        <Text style={[styles.text, small && styles.smallText, large && styles.largeText]}>{t.label}</Text>
      </View>
    </View>
  );
}

/** The fake "All" category: same look as a category chip, with a star. (Your mum takes a share of any post.) */
export function AllChip({ small, iconOnly = true }: { small?: boolean; iconOnly?: boolean }) {
  if (iconOnly)
    return (
      <View style={[styles.chip, styles.typeChip, styles.small, styles.iconChip]} accessibilityLabel="All">
        <Icon name="star" size={13} color="#fff" shadow={false} />
      </View>
    );
  return (
    <View style={[styles.chip, styles.typeChip, small && styles.small]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Icon name="star" size={small ? 12 : 14} color="#fff" shadow={false} />
        <Text style={[styles.text, small && styles.smallText]}>All</Text>
      </View>
    </View>
  );
}

/** Black or white, whichever reads better on a solid background colour (#rrggbb). */
export function contrastOn(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  if (!m) return '#fff';
  const lin = (c: string) => { const v = parseInt(c, 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(m[1]) + 0.7152 * lin(m[2]) + 0.0722 * lin(m[3]);
  // contrast vs white = 1.05/(L+0.05), vs black = (L+0.05)/0.05
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.05 ? '#ffffff' : '#111111';
}

export function TagChip({ tag, small, center }: { tag: TagId; small?: boolean; center?: boolean }) {
  const t = TAG_MAP[tag];
  return (
    <View style={[styles.chip, { backgroundColor: t.color, borderColor: contrastOn(t.color) }, small && styles.small, center && { alignSelf: 'center' }]}>
      <Text style={[styles.text, { color: contrastOn(t.color) }, small && styles.smallText]}>{t.label}</Text>
    </View>
  );
}

export function MatchChip({ match, small, iconOnly }: { match: ComboMatch; small?: boolean; iconOnly?: boolean }) {
  return match.kind === 'type' ? <TypeChip type={match.id} small={small} iconOnly={iconOnly} /> : <TagChip tag={match.id} small={small} />;
}

const KIND_LABEL: Record<PostKind, string> = { photo: '📸 Photo', video: '🎞️ Video', text: '💬 Text' };

export function KindChip({ kind, small }: { kind: PostKind; small?: boolean }) {
  return (
    <View style={[styles.chip, styles.kindChip, small && styles.small]}>
      <Text style={[styles.text, { color: '#d6d6e6' }, small && styles.smallText]}>{KIND_LABEL[kind]}</Text>
    </View>
  );
}

/**
 * A multiplier on 🧠: a red [×2] box followed by the brain icon (like "+4 🧠" for flat bonuses).
 * Accepts "1.5" (→ ×1.5) or "+1" (→ ×+1: adds 1 to a multiplier).
 */
export function MultChip({ value, small = true }: { value: string; small?: boolean }) {
  return (
    <View style={[styles.chip, styles.multChip, small && styles.small, styles.valueChip]}>
      <Text style={[styles.text, { color: '#fff' }, small && styles.smallText]}>×{value}</Text>
      <Brain size={small ? 14 : 17} />
    </View>
  );
}

/** A friend / app rarity as a round letter chip (C / U / R / L), same look as the avatar badges */
export function RarityChip({ rarity }: { rarity: RarityName }) {
  const r = RARITY[rarity];
  return (
    <View style={[styles.rarityChip, { backgroundColor: r.color }]} accessibilityLabel={r.label} testID={`rarity-chip-${rarity}`}>
      <Text style={styles.rarityChipText}>{r.letter}</Text>
    </View>
  );
}

const EDITION_CHIP = { rare: { bg: colors.gold, fg: '#1a1300', label: 'Rare' }, trending: { bg: '#4fd1ff', fg: '#06222c', label: 'Trending' }, viral: { bg: '#ff4dd2', fg: '#1a1426', label: 'Viral' } } as const;
/** A post edition (Rare / Trending / Viral) as a filled chip, same colors as on the post */
export function PostRarityChip({ rarity }: { rarity: 'rare' | 'trending' | 'viral' }) {
  const e = EDITION_CHIP[rarity];
  return (
    <View style={[styles.chip, styles.small, { borderColor: 'transparent', backgroundColor: e.bg }]}>
      <Text style={[styles.text, styles.smallText, { color: e.fg }]}>{e.label}</Text>
    </View>
  );
}

/** A flat 🧠 change: "+5 🧠" in a chip with just a border (no fill); red for a loss. */
export function GainChip({ value, small = true }: { value: string; small?: boolean }) {
  const neg = /^[−-]/.test(value);
  return (
    <View style={[styles.chip, small && styles.small, styles.valueChip, { borderColor: neg ? '#ff6b6b' : '#ffd23f', backgroundColor: 'transparent' }]}>
      <Text style={[styles.text, { color: neg ? '#ff8a80' : '#ffd23f' }, small && styles.smallText]}>{value.replace('-', '−')}</Text>
      <Brain size={small ? 14 : 17} />
    </View>
  );
}

/**
 * Renders effect text with references boxed:
 * [type:pets] [tag:cute] [kind:video] [mult:2] [mult:+1] [see] [like] [+3] [-2]
 */
export function RichText({ text, color = '#fff', size = 13, iconTypes, center }: { text: string; color?: string; size?: number; iconTypes?: boolean; center?: boolean }) {
  const parts = text.split(/(\[[^\]]+\])/g).filter(Boolean);
  return (
    <View style={[styles.inline, center && { justifyContent: 'center' }]}>
      {parts.map((part, i) => {
        const m = part.match(/^\[(.+)\]$/);
        if (!m) {
          return part
            .split(' ')
            .filter(Boolean)
            .map((w, j) =>
              w === '🧠' ? (
                <Brain key={`${i}-${j}`} size={Math.round(size * 1.25)} />
              ) : w === '👑' ? (
                <Clout key={`${i}-${j}`} size={Math.round(size * 1.25)} />
              ) : (
                <IconText key={`${i}-${j}`} style={[{ color, fontSize: size, fontWeight: '600' }, j === 0 && /^[:,.)]/.test(part) && { marginLeft: -4 }]}>
                  {w}
                </IconText>
              ),
            );
        }
        const [k, v] = m[1].split(':');
        if (k === 'all') return <AllChip key={i} small />;
        if (k === 'type') return <TypeChip key={i} type={v as TypeId} small iconOnly={iconTypes} />;
        if (k === 'tag') return <TagChip key={i} tag={v as TagId} small />;
        if (k === 'kind') return <KindChip key={i} kind={v as PostKind} small />;
        if (k === 'mult') return <MultChip key={i} value={v} small />;
        if (k === 'rarity' && v in RARITY) return <RarityChip key={i} rarity={v as RarityName} />;
        if (k === 'post' && (v === 'rare' || v === 'trending' || v === 'viral')) return <PostRarityChip key={i} rarity={v} />;
        if (k === 'see' || k === 'like' || k === 'share') return <ActionChip key={i} action={k} small />;
        if (k === 'both') return <ActionChip key={i} action="both" small />;
        if (k === 'app') return <AppGlyph key={i} id={v} size={Math.round(size * 1.35)} />;
        if (k === 'icon' && isIconName(v)) return <Icon key={i} name={v} size={size + 3} color={ICON_COLOR[v] ?? color} fill={v === 'heart' ? ICON_COLOR.heart : undefined} shadow={false} />;
        if (/^[+−-]\d/.test(k)) return <GainChip key={i} value={k} />;
        return (
          <Text key={i} style={{ color, fontSize: size }}>
            {part}
          </Text>
        );
      })}
    </View>
  );
}

/**
 * A linked effect, short, with icon-only chips:
 *   "the next [X] post" (waits however long it takes):  Next [eye]/[heart] [X] post: [Mult ×2]
 *   a combo on the next N posts (×N counts down):       If next is [X] (×3): [eye] +10 🧠
 * Flat 🧠 only adds to Seen; a Mult multiplies Seen and Like.
 */
export function ComboText({ combo, color = '#fff', size, iconTypes = true }: { combo: Combo; color?: string; size?: number; iconTypes?: boolean }) {
  const t = [styles.line, { color }, size ? { fontSize: size } : null];
  const acts = combo.add ? <ActionChip action="see" small /> : <ActionChip action="both" small />;
  const value = combo.add ? (
    <GainChip value={`+${combo.add}`} />
  ) : (
    <MultChip value={String(combo.mult)} small />
  );
  if (combo.untilHit)
    return (
      <View style={styles.inline}>
        <Text style={t}>Next</Text>
        {acts}
        <MatchChip match={combo.match} small iconOnly={iconTypes} />
        <Text style={t}>post:</Text>
        {value}
      </View>
    );
  return (
    <View style={styles.inline}>
      <Text style={t}>If next is</Text>
      <MatchChip match={combo.match} small iconOnly={iconTypes} />
      {combo.window > 1 && <Text style={[styles.line, styles.tries, size ? { fontSize: size } : null]}>(×{combo.window})</Text>}
      <Text style={t}>:</Text>
      {acts}
      {value}
    </View>
  );
}

/** height of every small chip */
const CHIP_H = 20;

const styles = StyleSheet.create({
  chip: { borderWidth: 1.5, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, alignSelf: 'flex-start' },
  kindChip: { borderColor: 'rgba(214,214,230,0.6)', backgroundColor: 'rgba(0,0,0,0.3)' },
  multChip: { borderColor: '#ff4d4d', backgroundColor: '#e53935' },
  rarityChip: { width: CHIP_H, height: CHIP_H, borderRadius: CHIP_H / 2, alignItems: 'center', justifyContent: 'center' },
  rarityChipText: { color: '#0d0b14', fontWeight: '900', fontSize: 11 },
  // a value chip: text + the brain icon inside
  valueChip: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  typeChip: { borderColor: 'rgba(255,255,255,0.85)', backgroundColor: 'rgba(0,0,0,0.35)' },
  // icon-only chips (Seen / Like / Share, categories): all the same box, icon centred
  iconChip: { paddingHorizontal: 0, paddingVertical: 0, width: CHIP_H + 2, alignItems: 'center', justifyContent: 'center' },
  text: { color: '#fff', fontWeight: '800', fontSize: 13 },
  // every small chip (text or icon) is exactly CHIP_H tall, content centred, so a row of them lines up
  small: { paddingHorizontal: 5, paddingVertical: 0, height: CHIP_H, justifyContent: 'center', borderRadius: 6, borderWidth: 1.2 },
  smallText: { fontSize: 12, lineHeight: 15 },
  large: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 9, borderWidth: 2 },
  largeText: { fontSize: 15, fontWeight: '900' },
  tries: { color: 'rgba(255,255,255,0.6)', fontWeight: '800' },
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

/** 👀 Seen / ❤️ Like, boxed like categories and tags: which of the post's two values an effect changes. */
/**
 * Which value an effect changes, as icon-only chips: [eye] Seen, [heart] Like, [share] Share.
 * "both" is two chips with a "/" between them.
 */
export function ActionChip({ action, small }: { action: 'see' | 'like' | 'share' | 'both'; small?: boolean }) {
  if (action === 'both')
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
        <ActionChip action="see" small={small} />
        <Text style={[styles.text, { color: '#c9b8ff' }, small && styles.smallText]}>/</Text>
        <ActionChip action="like" small={small} />
      </View>
    );
  const look = ACTION_LOOK[action];
  return (
    <View style={[styles.chip, styles.small, styles.iconChip, { borderColor: look.border, backgroundColor: `${look.border}22` }]} accessibilityLabel={look.label}>
      <Icon name={look.icon} size={13} color={look.color} fill={look.fill} strokeWidth={2.4} shadow={false} />
    </View>
  );
}
const ACTION_LOOK = {
  see: { icon: 'eye', border: '#8ab4ff', color: '#8ab4ff', fill: undefined, label: 'Seen' },
  like: { icon: 'heart', border: '#ff6b9a', color: '#ff8fb1', fill: '#ff8fb1', label: 'Like' },
  share: { icon: 'share', border: '#5ec8ff', color: '#5ec8ff', fill: undefined, label: 'Share' },
} as const;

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
  // post upgrades / Going Viral: their title says it ("Pets posts · Lvl 2")
  if (kind === 'category' && !keyId.includes(':')) return <Text style={styles.title}>{fallback}</Text>;
  if (kind === 'category') {
    const [type, act] = keyId.split(':');
    return (
      <View style={styles.inline}>
        <ActionChip action={act === 'like' ? 'like' : 'see'} />
        <TypeChip type={type as TypeId} />
        {level !== undefined && <Text style={styles.title}>Lvl {level}</Text>}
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
  stepPct,
  seeAmount,
  likeAmount,
  change,
}: {
  kind: string;
  keyId: string;
  fallback: string;
  stepPct: number;
  seeAmount: number;
  likeAmount: number;
  /** "now → after" (shop). Without it, the plain effect is shown (pack cards from old code paths). */
  change?: { from: string; to: string } | null;
}) {
  if (change) {
    const good = kind !== 'feed' || keyId.endsWith(':1');
    const toColor = kind === 'phone' ? '#fff' : good ? '#3ddc84' : '#ff5c5c';
    const lead = kind === 'feed' ? 'Frequency ' : '';
    const tail = kind === 'category' ? (keyId.endsWith(':like') ? ' 🧠 per like' : ' 🧠 per view') : '';
    // category upgrades: "+2 → +4 🧠 per view" (the title already says Seen / Like and the category)
    if (kind === 'category')
      return (
        <View style={styles.inline}>
          <Text style={styles.from}>{change.from}</Text>
          <Text style={styles.arrow}> → </Text>
          <IconText style={[styles.to, { color: toColor }]}>{`${change.to}${tail}`}</IconText>
        </View>
      );
    // account upgrades carry action icons ([icon:heart] …), so they go through RichText
    if (kind === 'phone')
      return (
        <View style={styles.inline}>
          <RichText text={change.from} color="rgba(255,255,255,0.6)" />
          <Text style={styles.arrow}> → </Text>
          <RichText text={change.to} color={toColor} />
        </View>
      );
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
    const pct = Math.round(stepPct * 100);
    return (
      <Text style={styles.detail}>
        Frequency <Text style={{ color: more ? '#3ddc84' : '#ff5c5c', fontWeight: '900' }}>{`${more ? '+' : '−'}${pct}%`}</Text>
      </Text>
    );
  }
  if (kind === 'category' && !keyId.includes(':')) return <RichText text={fallback} size={14} iconTypes center />;
  if (kind === 'category') {
    const action = keyId.endsWith(':like') ? 'like' : 'see';
    return (
      <RichText text={`[${action}] [+${action === 'see' ? seeAmount : likeAmount}] per level`} />
    );
  }
  return <RichText text={fallback} />;
}
