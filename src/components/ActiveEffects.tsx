import { useRef, useState } from 'react';
import { Anchor, Popover, tapAnchor, ViewRef } from './Popover';
import { BOSS_COLOR, BossTip } from './Tip';
import { stickerSm } from './Sticker';
import { FONT } from './AnimeText';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Pressable } from './Pressable';
import { RichText } from './Chips';
import { BossPic } from './BossPic';
import { Icon } from './Icons';
import { HAND_NAMES } from '../game/hands';
import { BOSS_MAP, bossText } from '../game/bosses';
import { describeBuff } from '../game/run';
import { TYPES } from '../game/content';
import { NightState } from '../game/types';
import { handWidth, THUMB_H, THUMB_R } from './HandTracker';
import { tr } from '../i18n';

/** One active effect: who it's from, the full rule, and a short form for the banner. */
export interface ActiveEffect {
  source: string;
  text: string;
  short: string;
}

/**
 * What's active, by how long it lasts. Tonight = tonight's boss (boss nights only) and buffs. Run = levels earned tonight.
 */
export function activeEffects(night: NightState): { tonight: ActiveEffect[]; run: ActiveEffect[]; log: ActiveEffect[] } {
  const tonight: ActiveEffect[] = [];
  if (night.boss) {
    const b = BOSS_MAP[night.boss];
    tonight.push({ source: tr`${b.icon} ${b.name} · boss`, text: bossText(b.id, night), short: `${b.icon} ${b.name}` });
  }
  for (const bf of night.buffs) tonight.push({ source: bf.source, text: describeBuff(bf), short: describeBuff(bf) });
  // levels earned tonight (events): already active, kept for the rest of the run
  const run: ActiveEffect[] = [];
  const d = night.runDelta ?? {};
  for (const t of TYPES) {
    const see = d.catSeen?.[t.id] ?? 0;
    const like = d.catLike?.[t.id] ?? 0;
    const sg = (v: number) => (v > 0 ? `+${v}` : `−${-v}`);
    if (see) run.push({ source: tr('Category upgrade'), text: tr`[see] [type:${t.id}] ${sg(see)} level`, short: `[see] [type:${t.id}] ${sg(see)}` });
    if (like) run.push({ source: tr('Category upgrade'), text: tr`[like] [type:${t.id}] ${sg(like)} level`, short: `[like] [type:${t.id}] ${sg(like)}` });
  }
  // what triggers did tonight, newest first
  const log = (night.eventLog ?? []).slice(-8).reverse().map((e) => ({ source: e.source, text: e.text, short: e.text }));
  return { tonight, run, log };
}

/** the banner's one line of chips */
const BANNER_COLOR = 'rgb(98,72,214)';

const styles = StyleSheet.create({
  button: { position: 'absolute', top: 0, height: THUMB_H, borderRadius: THUMB_R, ...stickerSm },
  // (cut to the button's corners, inside its border)
  buttonInner: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: THUMB_R - 2 },
  // (Demonetized: the hit to avoid now)
  picked: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 1, backgroundColor: 'rgba(0,0,0,0.78)', color: '#fff', fontFamily: FONT.black, fontSize: 9, lineHeight: 10.5, textAlign: 'center' },
  count: { position: 'absolute', top: -7, right: -9, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#111', fontWeight: '900', fontSize: 11 },
  itemText: { flexDirection: 'row', gap: 6, paddingLeft: 12 },
  dot: { color: 'rgba(255,255,255,0.8)', fontSize: 13, lineHeight: 18 },
  section: { color: 'rgba(255,255,255,0.75)', fontFamily: FONT.black, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase' },
});

/**
 * Beside your hand, as tall as its places, each with a tooltip: tonight's boss on the left (boss nights only), what's on all
 * night (buffs, levels earned tonight) on the right, with how many there are. `width`: the screen's.
 */
export function ActiveTile({ night, width, places }: { night: NightState; width: number; /** places in your hand */ places: number }) {
  const { run } = activeEffects(night);
  // the effects only (no "who it's from"): what each one does
  const effects = [...night.buffs.map((bf) => ({ source: '', text: describeBuff(bf), short: '' }))].filter((e) => e.text.trim());
  const boss = night.boss ? BOSS_MAP[night.boss] : null;
  if (!boss && !effects.length && !run.length) return null;
  // in the middle of the free space beside the hand (narrower on a narrow phone)
  const side = (width - handWidth(places)) / 2;
  const w = Math.min(THUMB_H, side - 8);
  const at = (side - w) / 2;
  return (
    <View style={{ height: THUMB_H }} pointerEvents="box-none">
      {boss && (
        <SquareTip place={{ left: at, width: w }} color={BOSS_COLOR[boss.tier]} testID="boss-tile" tipTestID="boss-effects" label={tr`Boss: ${boss.name}`} face={<><View style={night.calm && { opacity: 0.4 }}><BossPic id={boss.id} size={THUMB_H} radius={0} /></View>{night.taxed && <Text style={styles.picked} numberOfLines={2} testID="boss-picked">{HAND_NAMES[night.taxed]}</Text>}</>}>
          <BossTip id={boss.id} picked={night} note={night.calm ? tr('Boss: blocked') : tr('Boss')} />
        </SquareTip>
      )}
      {(effects.length > 0 || run.length > 0) && (
        <SquareTip
          place={{ right: at, width: w }}
          color={BANNER_COLOR}
          testID="active-tile"
          tipTestID="active-effects"
          label={tr`${effects.length + run.length} effects on now`}
          count={effects.length + run.length}
          face={<Icon name="moonPlus" size={32} color="#fff" shadow={false} />}
        >
          {effects.length > 0 && <Effects items={effects} prefix="tonight" />}
          {run.length > 0 && (
            <>
              {effects.length > 0 && <Text style={styles.section}>{tr('Earned on this target')}</Text>}
              <Effects items={run} prefix="run" />
            </>
          )}
        </SquareTip>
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
            <RichText text={e.text} size={14} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** A square button (a picture or an icon, maybe a count) that opens its tooltip under it */
function SquareTip({ place, color, face, count, label, testID, tipTestID, children }: { place: ViewStyle; color: string; face: React.ReactNode; count?: number; label: string; testID: string; tipTestID: string; children: React.ReactNode }) {
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const ref = useRef<ViewRef>(null);
  return (
    <>
      <Pressable
        ref={(el) => {
          ref.current = el;
        }}
        onPress={() => (anchor ? setAnchor(null) : tapAnchor(ref, setAnchor))}
        style={[styles.button, place, { backgroundColor: color }]}
        testID={testID}
        accessibilityLabel={label}
      >
        {/* (its content takes no touches: the tap must land on the button itself, so its position is the button's) */}
        <View pointerEvents="none" style={{ flex: 1 }}>
          <View style={styles.buttonInner}>{face}</View>
          {count !== undefined && (
            <View style={styles.count}>
              <Text style={styles.countText}>{count}</Text>
            </View>
          )}
        </View>
      </Pressable>
      <Popover anchor={anchor} onClose={() => setAnchor(null)} testID={tipTestID}>
        <View style={{ gap: 6 }}>{children}</View>
      </Popover>
    </>
  );
}
