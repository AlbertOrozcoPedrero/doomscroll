import { levelLabel } from '../game/economy';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Brain, Icon, IconText, TypeIcon } from './Icons';
import { FRIEND_MAP, friendMaxLevel, friendText } from '../game/friends';
import { useRunStore } from '../state/runStore';
import { runInfo } from '../game/runInfo';
import type { RunInfo } from '../game/types';

/** The run as friends see it (for texts like "tonight: Pets" or "now 3 friends") */
function useRunInfo(): RunInfo | undefined {
  const save = useRunStore((s) => s.save);
  return useMemo(() => (save ? runInfo(save) : undefined), [save]);
}
import type { TypeId } from '../game/types';
import { colors, RARITY, RarityName } from '../theme';
import { AllChip, RichText, TypeChip } from './Chips';

const RARITY_RING = { common: 'rgba(255,255,255,0.35)', uncommon: RARITY.uncommon.color, rare: RARITY.rare.color, legend: RARITY.legend.color } as const;

/** Round letter badge for a rarity (C / U / R / L). The norm: top-left corner of anything that has a rarity. */
export function RarityBadge({ rarity, size = 18 }: { rarity: RarityName; size?: number }) {
  const r = RARITY[rarity] ?? RARITY.common;
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: r.color }]} accessibilityLabel={r.label} testID={`rarity-${rarity}`}>
      <Text style={[styles.badgeText, { fontSize: size * 0.58 }]}>{r.letter}</Text>
    </View>
  );
}

export function FriendAvatar({ id, size, showName = true, badge = true }: { id: string; size: number; showName?: boolean; badge?: boolean }) {
  const f = FRIEND_MAP[id];
  if (!f) return null;
  return (
    <View style={{ alignItems: 'center', width: size + 16 }}>
      {/* Instagram-style story ring */}
      <View style={[styles.ring, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2, borderColor: RARITY_RING[f.rarity] }]}>
        <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: f.color }]}>
          <Text style={{ fontSize: size * 0.55 }}>{f.avatar}</Text>
        </View>
        {badge && <FriendBadges id={id} size={Math.max(16, Math.round(size * 0.4))} />}
      </View>
      {showName && (
        <Text style={styles.name} numberOfLines={1}>
          {f.title.replace(/^The /, '')}
        </Text>
      )}
    </View>
  );
}

/** Five circles: your friends plus empty slots. */
export function FriendsRow({ friends, slots, width, selected, onPress }: { friends: string[]; slots: number; width: number; selected?: string | null; onPress?: (id: string) => void }) {
  const cell = width / slots;
  const size = Math.min(54, cell - 20);
  return (
    <View style={[styles.row, { width }]} testID="friends-row">
      {Array.from({ length: slots }).map((_, i) => {
        const id = friends[i];
        return (
          <View key={i} style={{ width: cell, alignItems: 'center' }}>
            {id ? (
              <Pressable onPress={() => onPress?.(id)} style={selected === id && { transform: [{ scale: 1.08 }] }} testID={`friend-${id}`}>
                <FriendAvatar id={id} size={size} />
              </Pressable>
            ) : (
              <View style={[styles.empty, { width: size + 6, height: size + 6, borderRadius: (size + 6) / 2 }]} />
            )}
          </View>
        );
      })}
    </View>
  );
}

export function FriendDetails({ id, unfriendValue, onUnfriend }: { id: string; unfriendValue?: number; onUnfriend?: () => void }) {
  const f = FRIEND_MAP[id];
  const level = useRunStore((s) => s.save?.friendLevels?.[id] ?? 1);
  const run = useRunInfo();
  if (!f) return null;
  return (
    <View style={styles.card} testID="friend-details">
      <FriendAvatar id={id} size={44} showName={false} badge />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>
          {f.title}
        </Text>
        <RichText text={friendText(f, level, run)} />
      </View>
      {onUnfriend && unfriendValue !== undefined && (
        <Pressable onPress={onUnfriend} style={styles.btn} testID="unfriend">
          <Text style={styles.btnText}>Unfriend</Text>
          <IconText style={styles.btnValue}>+{unfriendValue} 🧠</IconText>
        </Pressable>
      )}
    </View>
  );
}


/**
 * The one way a friend is shown everywhere (pack suggestions, shop offers, your friends, share sheet):
 * avatar (rarity badge) · name (+ level) · what they do at that level, and an optional action on the right.
 * `level`: the level to show (e.g. the next level for a level-up offer); default = your friend's level.
 */
export function FriendRow({ id, level, action, extra, trailing, dim, testID, style }: { id: string; level?: number; action?: ReactNode; extra?: ReactNode; trailing?: ReactNode; dim?: boolean; testID?: string; style?: object }) {
  const f = FRIEND_MAP[id];
  const owned = useRunStore((s) => s.save?.friendLevels?.[id] ?? 1);
  const run = useRunInfo();
  if (!f) return null;
  const lvl = level ?? owned;
  return (
    <View style={[styles.fRow, style, dim && { opacity: 0.4 }]} testID={testID}>
      <View style={styles.fLeft}>
        <FriendAvatar id={id} size={44} showName={false} badge />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.fNameRow}>
          <Text style={[styles.fName, { flexShrink: 1 }]} numberOfLines={1}>
            {f.title}
          </Text>
          {friendMaxLevel(id) > 1 && lvl > 1 && (
            <Text style={styles.fLevel} testID={`level-${id}`}>
              {levelLabel(lvl, friendMaxLevel(id))}
            </Text>
          )}
        </View>
        {extra}
        <RichText text={friendText(f, lvl, run)} size={12} color={colors.textDim} />
      </View>
      {action}
      {trailing}
    </View>
  );
}

/** A friend's categories (who you can share with) as chips. Your mum: the fake "All". */
export function FriendCategory({ id, iconOnly }: { id: string; iconOnly?: boolean }) {
  const f = FRIEND_MAP[id];
  if (!f) return null;
  if (f.anyCategory) return <AllChip small iconOnly={iconOnly} />;
  if (!f.types.length) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 3 }}>
      {f.types.map((t) => <TypeChip key={t} type={t} small iconOnly={iconOnly} />)}
    </View>
  );
}

/** Category badge for an avatar corner: the same square icon chip as everywhere (star = any category), on a solid backing. */
function CategoryBadge({ type }: { type?: TypeId }) {
  return (
    <View style={styles.catBadge} testID={`cat-badge-${type ?? 'all'}`}>
      {type ? <TypeChip type={type} small /> : <AllChip small />}
    </View>
  );
}

/** The avatar's corner badges: rarity top-left, category bottom-left, second category (pair friends) bottom-right. */
function FriendBadges({ id, size }: { id: string; size: number }) {
  const f = FRIEND_MAP[id];
  if (!f) return null;
  const cats: (TypeId | undefined)[] = f.anyCategory ? [undefined] : f.types;
  return (
    <>
      <View style={[styles.corner, { left: -4, top: -4 }]}>
        <RarityBadge rarity={f.rarity} size={size} />
      </View>
      {cats.length > 0 && (
        <View style={[styles.corner, { left: -6, bottom: -5 }]}>
          <CategoryBadge type={cats[0]} />
        </View>
      )}
      {cats.length > 1 && (
        <View style={[styles.corner, { right: -6, bottom: -5 }]}>
          <CategoryBadge type={cats[1]} />
        </View>
      )}
    </>
  );
}

/** Blue action button used on friend rows (Add friend / Share). */
/**
 * Add / Level up a friend: an icon, no words. Add = a plus on blue; Level up = the green up arrow (like upgrades);
 * done = a check. Any other label is written out.
 */
export function FriendButton({ label, onPress, disabled, testID }: { label: string; onPress: () => void; disabled?: boolean; testID?: string }) {
  const icon = label === 'Add' ? 'plus' : label === 'Level up' ? 'up' : label === 'Added' || label === 'Levelled up' ? 'check' : null;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.fBtn, icon && styles.fBtnIcon, label === 'Level up' && styles.fBtnUp, disabled && styles.fBtnOff, pressed && { opacity: 0.75 }]}
      testID={testID}
      hitSlop={6}
    >
      {icon === 'up' ? (
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path d="M12 20V5M5 11.5 12 4.5l7 7" stroke="#fff" strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ) : icon ? (
        <Icon name={icon as 'plus' | 'check'} size={22} color="#fff" strokeWidth={2.8} shadow={false} />
      ) : (
        <IconText style={styles.fBtnText}>{label}</IconText>
      )}
    </Pressable>
  );
}

/** "Remove · +N 🧠": first tap asks, second tap removes (resets after a moment). */
export function RemoveFriendButton({ value, onRemove, testID }: { value: number; onRemove: () => void; testID?: string }) {
  const [armed, setArmed] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (t.current) clearTimeout(t.current);
  }, []);
  const press = () => {
    if (armed) {
      if (t.current) clearTimeout(t.current);
      setArmed(false);
      onRemove();
      return;
    }
    setArmed(true);
    t.current = setTimeout(() => setArmed(false), 2500);
  };
  return (
    <Pressable onPress={press} style={({ pressed }) => [styles.rmBtn, armed && styles.rmBtnArmed, pressed && { opacity: 0.75 }]} testID={testID} hitSlop={6}>
      <Text style={[styles.rmText, armed && { color: '#fff' }]}>{armed ? 'Sure?' : 'Remove'}</Text>
      <View style={styles.rmValue}>
        <Text style={[styles.rmValueText, armed && { color: '#fff' }]}>+{value}</Text>
        <Brain size={13} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fLeft: { alignItems: 'center', gap: 5, minWidth: 48 },
  fRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12 },
  fNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fLevel: { flexShrink: 0, color: '#0b0a12', backgroundColor: colors.dopamine, fontWeight: '900', fontSize: 11, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, overflow: 'hidden' },
  fName: { color: colors.text, fontWeight: '900', fontSize: 15 },
  corner: { position: 'absolute' },
  catBadge: { backgroundColor: '#1a1626', borderRadius: 6 },
  badge: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg },
  badgeText: { color: '#0b0a12', fontWeight: '900', includeFontPadding: false },
  fBtn: { backgroundColor: '#3b82f6', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  fBtnIcon: { width: 46, height: 42, paddingHorizontal: 0, paddingVertical: 0, alignItems: 'center', justifyContent: 'center' },
  fBtnUp: { backgroundColor: '#2fbf71' },
  fBtnOff: { backgroundColor: colors.surface2, opacity: 0.6 },
  fBtnText: { color: '#fff', fontWeight: '900', fontSize: 13 },
  rmBtn: { borderWidth: 1.5, borderColor: colors.danger, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center', minWidth: 74 },
  rmBtnArmed: { backgroundColor: colors.danger },
  rmText: { color: colors.danger, fontWeight: '900', fontSize: 12 },
  rmValue: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  rmValueText: { color: colors.dopamine, fontWeight: '900', fontSize: 12 },
  ring: { borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  name: { color: '#fff', fontSize: 11, fontWeight: '700', marginTop: 4 },
  row: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 22, paddingVertical: 10 },
  empty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.18)' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: 16, padding: 12 },
  title: { color: colors.text, fontWeight: '900', fontSize: 16 },
  sub: { color: colors.textDim, fontWeight: '600', fontSize: 13 },
  desc: { color: colors.text, marginTop: 2 },
  btn: { backgroundColor: colors.surface2, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center' },
  btnText: { color: colors.danger, fontWeight: '800', fontSize: 12 },
  btnValue: { color: colors.dopamine, fontWeight: '800', fontSize: 12 },
  panel: { backgroundColor: 'rgba(11,11,18,0.98)' },
  panelCount: { color: colors.textDim, textAlign: 'center', marginTop: 10 },
  emptyText: { color: colors.textDim, textAlign: 'center', marginTop: 40, lineHeight: 22 },
});
