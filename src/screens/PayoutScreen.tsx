/**
 * A batch beaten: what it paid, the next thing you scroll to after its posts. Line by line and the total, then what your
 * friends did after it, a card each. Collect: it flies to your clout, and the feed goes on to the shop. Behind it, a
 * random picture.
 */
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT } from '../components/AnimeText';
import { CloutSpot, STATUS_PAD, StatusRow, statusTop } from '../components/CloutSpot';
import { FEED_BOTTOM, FEED_GAP, FEED_LEFT, FeedButton } from '../components/FeedButton';
import { Clout, IconText } from '../components/Icons';
import { keyed } from '../components/keyWords';
import { RichText } from '../components/Chips';
import { ItemPic } from '../components/ItemPic';
import { Pic } from '../components/Pic';
import type { ViewRef } from '../components/Popover';
import { randomPic } from '../components/randomPic';
import { RunMenuButton } from '../components/RunMenu';
import { S, sticker, StickerButton } from '../components/Sticker';
import { likesLeftText } from '../game/engine';
import { friendHandle, friendOf } from '../game/friends';
import { HAND_NAMES } from '../game/hands';
import { runBalance } from '../game/runBalance';
import { OBJECT_MAP, objectLabel } from '../game/objects';
import { NightResult, SaveData } from '../game/types';
import { playFx, rectOf } from '../state/fx';
import { GuideSpot } from '../components/GuideSpot';
import { tr } from '../i18n';

const ANIMATE = process.env.NODE_ENV !== 'test';
/** your clout counts up before the feed goes on */
const COUNT_MS = 480;

/** All the clout a batch brought: its pay, and what a friend you had no room for paid */
export const paidIn = (save: Pick<SaveData, 'lastPayout'>) => (save.lastPayout?.total ?? 0) + (save.lastPayout?.found?.clout ?? 0);
/** Your clout before that */
export const beforePay = (save: Pick<SaveData, 'lastPayout' | 'clout'>) => Math.max(0, save.clout - paidIn(save));
/** The part of it filters and your friends had already shown next to your clout */
export const shownAtNight = (save: Pick<SaveData, 'lastPayout'>) => (save.lastPayout?.filters ?? 0) + (save.lastPayout?.friends ?? 0);

function Friend({ id, text, testID }: { id: string; text: string; testID: string }) {
  return (
    <View style={[styles.card, styles.friend]} testID={testID}>
      <ItemPic id={id} size={38} />
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>{friendHandle(friendOf(id))}</Text>
        <IconText style={styles.did}>{keyed(text)}</IconText>
      </View>
    </View>
  );
}

/** A line of what it paid (How to play too) */
export function PayLine({ label, n, big, testID }: { label: ReactNode; n: number; big?: boolean; testID?: string }) {
  return (
    <View style={styles.line} testID={testID}>
      {typeof label === 'string' && !big ? <View style={{ flex: 1 }}><RichText text={label} size={15} color="#cfc6ef" /></View> : <Text style={[styles.label, big && styles.bigLabel]}>{label}</Text>}
      <Text style={[styles.n, big && styles.bigN]}>+{n}</Text>
      <Clout size={big ? 26 : 16} />
    </View>
  );
}

export function PayoutScreen({ save, result, onNext }: { save: SaveData; result: NightResult; onNext: () => void }) {
  const insets = useSafeAreaInsets();
  const pay = save.lastPayout;
  const total = paidIn(save);
  const [collected, setCollected] = useState(false);
  const button = useRef<ViewRef>(null);
  const pressed = useRef(false);
  const next = useRef(onNext);
  next.current = onNext;
  const collect = () => {
    if (pressed.current) return;
    pressed.current = true;
    playFx({ kind: 'clout', n: total, now: true, from: rectOf(button).then((r) => r && { x: r.x + r.w / 2, y: r.y + r.h / 2, size: r.h }), landed: () => setCollected(true) });
  };
  // it's in: the shop comes
  useEffect(() => {
    if (!collected) return;
    if (!ANIMATE) return next.current();
    const t = setTimeout(() => next.current(), COUNT_MS);
    return () => clearTimeout(t);
  }, [collected]);
  const lines: [string, number | undefined][] = pay
    ? [[result.boss ? tr('Boss') : tr('Target'), pay.night], [likesLeftText(result, runBalance(save)), pay.likes], [tr('Filters'), pay.filters], [tr('Friends'), pay.friends], [tr('Interest'), pay.interest]]
    : [];
  return (
    <View style={styles.root} testID="payout">
      <Pic source={randomPic(save, 'payout')} style={styles.pic} testID="payout-pic" />
      <LinearGradient colors={['rgba(19,11,42,0.75)', 'rgba(19,11,42,0)']} style={styles.topShade} pointerEvents="none" />
      <LinearGradient colors={['rgba(19,11,42,0)', 'rgba(19,11,42,0.8)', S.night[2]]} locations={[0, 0.45, 1]} style={styles.shade} pointerEvents="none" />
      <View style={[styles.top, { top: statusTop(insets.top) }]}>
        <StatusRow topInset={insets.top}>
          <RunMenuButton save={collected ? save : { ...save, clout: beforePay(save) }} />
          <CloutSpot value={collected ? save.clout : beforePay(save)} />
        </StatusRow>
      </View>

      {/* (it reaches the top: the menu button under it still takes its touches) */}
      <View pointerEvents="box-none" style={[styles.body, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + FEED_BOTTOM }]}>
        <GuideSpot id="collect" style={styles.paid}>
        {/* (many friends' doings scroll) */}
        <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={styles.cards} showsVerticalScrollIndicator={false} bounces={false}>
          <View style={styles.card} testID="payout-lines">
            {lines.map(([label, n]) => !!n && <PayLine key={label} label={label} n={n} />)}
            <View style={styles.rule} />
            <PayLine label={tr('Total')} n={pay?.total ?? 0} big testID="payout-total" />
          </View>
          {pay?.found && <Friend id={pay.found.friend} text={pay.found.clout ? tr`Dug up, but you had no room: +${pay.found.clout} 👑` : tr('Dug up a Rare friend: now in your bar')} testID="payout-found" />}
          {pay?.news?.map((n, i) => (
            <Friend
              key={i}
              id={n.friend}
              text={n.left ? tr('Unfollowed you') : n.post ? tr`Put a copy of a ${tr(n.post)} post in your feed` : n.object ? tr`Brought you ${objectLabel(OBJECT_MAP[n.object])}` : tr`${HAND_NAMES[n.level!]} gained a level`}
              testID={`payout-news-${i}`}
            />
          ))}
        </ScrollView>
        <View style={styles.foot}>
          <FeedButton save={save} />
          <View ref={button} collapsable={false} style={{ flex: 1 }}>
            <StickerButton label={tr`Collect +${total}`} onPress={collect} testID="collect">
              <Clout size={20} />
            </StickerButton>
          </View>
        </View>
        </GuideSpot>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: S.night[2] },
  // (a little up: the lines are over its lower half)
  pic: { position: 'absolute', top: '-10%', left: 0, width: '100%', height: '100%' },
  topShade: { position: 'absolute', top: 0, left: 0, right: 0, height: 110 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '72%' },
  top: { position: 'absolute', left: STATUS_PAD, right: STATUS_PAD },
  body: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 14 },
  paid: { flexShrink: 1, gap: 8 },
  foot: { flexDirection: 'row', gap: FEED_GAP, marginHorizontal: FEED_LEFT - 14 },
  // (room for the cards' ring and shadow, which a scroll view cuts off)
  cards: { gap: 13, paddingHorizontal: 4, paddingTop: 4, paddingBottom: 9 },
  card: { ...sticker, backgroundColor: S.dark, borderRadius: 17, paddingHorizontal: 15, paddingVertical: 11, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  label: { flex: 1, color: '#cfc6ef', fontFamily: FONT.heavy, fontSize: 15 },
  n: { color: S.gold, fontFamily: FONT.black, fontSize: 18, lineHeight: 25, fontVariant: ['tabular-nums'] },
  bigLabel: { color: '#fff', fontSize: 20 },
  bigN: { fontSize: 30, lineHeight: 37 },
  rule: { height: 2, backgroundColor: 'rgba(255,255,255,0.2)', marginVertical: 4 },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 8 },
  name: { color: '#fff', fontFamily: FONT.heavy, fontSize: 15, lineHeight: 20 },
  did: { color: '#cfc6ef', fontFamily: FONT.heavy, fontSize: 13, lineHeight: 18 },
});
