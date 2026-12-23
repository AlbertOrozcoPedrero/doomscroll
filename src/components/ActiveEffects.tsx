import { useRef, useState } from 'react';
import { Anchor, anchorFor, Popover, ViewRef } from './Popover';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RichText } from './Chips';
import { Icon, IconText } from './Icons';
import { BOSS_MAP } from '../game/bosses';
import { describeBuff } from '../game/run';
import { TYPES } from '../game/content';
import { NightState } from '../game/types';
import { colors } from '../theme';

/** One active effect: who it's from, the full rule, and a short form for the banner. */
export interface ActiveEffect {
  source: string;
  text: string;
  short: string;
}

/**
 * What's active, by how long it lasts. Tonight = tonight's boss (boss nights only) and skip buffs. Week = effects that last the whole week (none in the game yet: the
 * section only shows once something gives one).
 */
export function activeEffects(night: NightState): { week: ActiveEffect[]; tonight: ActiveEffect[]; run: ActiveEffect[]; log: ActiveEffect[] } {
  const tonight: ActiveEffect[] = [];
  if (night.boss) {
    const b = BOSS_MAP[night.boss];
    tonight.push({ source: `${b.icon} ${b.name} · ${b.tier === 'minor' ? 'Saturday boss' : 'boss'}`, text: b.description, short: `${b.icon} ${b.name}` });
  }
  for (const bf of night.buffs) tonight.push({ source: bf.source, text: describeBuff(bf), short: describeBuff(bf) });
  // levels earned tonight (events): already active, kept for the rest of the run
  const run: ActiveEffect[] = [];
  const d = night.runDelta ?? {};
  for (const t of TYPES) {
    const see = d.catSeen?.[t.id] ?? 0;
    const like = d.catLike?.[t.id] ?? 0;
    const sg = (v: number) => (v > 0 ? `+${v}` : `−${-v}`);
    if (see) run.push({ source: 'Category upgrade', text: `[see] [type:${t.id}] ${sg(see)} level`, short: `[see] [type:${t.id}] ${sg(see)}` });
    if (like) run.push({ source: 'Category upgrade', text: `[like] [type:${t.id}] ${sg(like)} level`, short: `[like] [type:${t.id}] ${sg(like)}` });
  }
  // what triggers did tonight, newest first
  const log = (night.eventLog ?? []).slice(-8).reverse().map((e) => ({ source: e.source, text: e.text, short: e.text }));
  return { week: [], tonight, run, log };
}

/** the banner's one line of chips */
const BANNER_COLOR = 'rgb(98,72,214)';
const BOSS_COLOR = 'rgb(190,48,45)';
const MINOR_BOSS_COLOR = 'rgb(196,110,24)';

const styles = StyleSheet.create({
  // (room above and to the right for a count badge, which sits over the button's corner: the post's effects area clips)
  buttons: { alignItems: 'flex-start', gap: 14, paddingTop: 8, paddingRight: 10 },
  bossFace: { fontSize: 17 },
  button: { alignSelf: 'flex-start', width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: '#fff' },
  buttonInner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', top: -7, right: -9, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#111', fontWeight: '900', fontSize: 11 },
  itemText: { flexDirection: 'row', gap: 6, paddingLeft: 12 },
  dot: { color: 'rgba(255,255,255,0.8)', fontSize: 13, lineHeight: 18 },
  section: { color: 'rgba(255,255,255,0.75)', fontWeight: '900', fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' },
  itemSource: { color: colors.text, fontWeight: '800', fontSize: 14 },
});

/**
 * Bento layout: under the Seen box, small round buttons, each with a tooltip: tonight's boss (boss nights only),
 * then what's on all night (your gifts and other buffs, levels earned tonight) with how many there are.
 */
export function ActiveTile({ night }: { night: NightState }) {
  const { week, run } = activeEffects(night);
  // the effects only (no "who it's from"): what each one does
  const effects = [...week, ...night.buffs.map((bf) => ({ source: '', text: describeBuff(bf), short: '' }))].filter((e) => e.text.trim());
  const boss = night.boss ? BOSS_MAP[night.boss] : null;
  if (!boss && !effects.length && !run.length) return null;
  return (
    <View style={styles.buttons}>
      {boss && (
        <RoundTip color={boss.tier === 'minor' ? MINOR_BOSS_COLOR : BOSS_COLOR} testID="boss-tile" tipTestID="boss-effects" label={`Tonight's boss: ${boss.name}`} face={<IconText style={styles.bossFace}>{boss.icon}</IconText>}>
          <Text style={styles.section}>{boss.tier === 'minor' ? 'Saturday boss' : 'Boss'}</Text>
          <IconText style={styles.itemSource}>
            {boss.icon} {boss.name}
          </IconText>
          <RichText text={boss.description} size={13} />
        </RoundTip>
      )}
      {(effects.length > 0 || run.length > 0) && (
        <RoundTip
          color={BANNER_COLOR}
          testID="active-tile"
          tipTestID="active-effects"
          label={`${effects.length + run.length} effects on tonight`}
          count={effects.length + run.length}
          face={<Icon name="sparkle" size={18} color="#fff" shadow={false} />}
        >
          {effects.length > 0 && <Effects items={effects} prefix="tonight" />}
          {run.length > 0 && (
            <>
              {effects.length > 0 && <Text style={styles.section}>Earned tonight</Text>}
              <Effects items={run} prefix="run" />
            </>
          )}
        </RoundTip>
      )}
    </View>
  );
}

/** just what each one does, a bullet each */
function Effects({ items, prefix }: { items: ActiveEffect[]; prefix: string }) {
  return (
    <View style={{ gap: 6 }}>
      {items.map((e, i) => (
        <View key={i} style={[styles.itemText, { paddingLeft: 0 }]} testID={`active-${prefix}-${i}`}>
          <Text style={styles.dot}>•</Text>
          <View style={{ flexShrink: 1 }}>
            <RichText text={e.text} size={13} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** A small round button (an icon, maybe a count) that opens its tooltip under it */
function RoundTip({ color, face, count, label, testID, tipTestID, children }: { color: string; face: React.ReactNode; count?: number; label: string; testID: string; tipTestID: string; children: React.ReactNode }) {
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const size = useRef({ w: 0, h: 0 });
  const ref = useRef<ViewRef>(null);
  return (
    <>
      <Pressable
        ref={(el) => {
          ref.current = el;
        }}
        onPress={(e) => (anchor ? setAnchor(null) : anchorFor(e, ref, size.current, setAnchor))}
        onLayout={(e) => (size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={[styles.button, { backgroundColor: color }]}
        testID={testID}
        accessibilityLabel={label}
      >
        {/* (its content takes no touches: the tap must land on the button itself, so its position is the button's) */}
        <View pointerEvents="none" style={styles.buttonInner}>
          {face}
          {count !== undefined && (
            <View style={styles.count}>
              <Text style={styles.countText}>{count}</Text>
            </View>
          )}
        </View>
      </Pressable>
      <Popover anchor={anchor} onClose={() => setAnchor(null)} color={color} testID={tipTestID}>
        <View style={{ gap: 6 }}>{children}</View>
      </Popover>
    </>
  );
}
