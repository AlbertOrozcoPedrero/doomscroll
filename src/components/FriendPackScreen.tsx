/**
 * An open Friend pack (objectPack.ts): friends to follow, as stories (PackStories). One that comes Hyped, Trending or
 * Viral looks it, as a post does in the feed: its foil and its frame. Follow: its face flies into your bar. A full bar:
 * sell a friend first (drag it onto Sell).
 */
import { useLayoutEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { friendLines, friendTextNow, morningFacts } from '../game/currently';
import { FRIEND_MAP, friendHandle, friendOf } from '../game/friends';
import { runBalance } from '../game/runBalance';
import { applyPackWhy } from '../game/objectPack';
import { playFx, Rect, setAway, Spot, useFx } from '../state/fx';
import { RARITY } from '../theme';
import { FONT, INK, OutlinedText } from './AnimeText';
import { FRIEND_ART } from './friendArt.generated';
import { STORE_PIC } from './ItemPic';
import { PackProps, PackStories, StoryItem } from './PackStories';
import { Pic } from './Pic';
import { RarityFrame, RarityIcon } from './PostLook';
import { stickerSm } from './Sticker';
import { Explained, TipLines } from './Tip';
import { tr } from '../i18n';

/** (behind a friend with no picture) */
const COLORS: [string, string] = ['#4a2596', '#130b2a'];
const spotIn = (r: Rect): Spot => ({ x: r.x + r.w / 2, y: r.y + r.h / 2, size: Math.min(r.w, STORE_PIC * 1.6) });

export function FriendPackScreen(p: PackProps) {
  const { save, onUse } = p;
  const pack = save.objectPack!;
  const items = pack.objects.map((id, i): StoryItem => {
    const f = { ...FRIEND_MAP[id], buzz: pack.buzz?.[id] };
    const lines = friendLines(f, friendTextNow(f, morningFacts(save), { offer: true, last: save.lastObject }));
    const rarity = RARITY[f.rarity];
    const art = FRIEND_ART[id];
    return {
      key: id,
      label: `${friendHandle(f)}, ${rarity.label}`,
      look: { art: art?.tall, colors: COLORS, tint: false, rarity: f.buzz ?? 'common' },
      words: (
        <>
          <View style={styles.row}>
            <OutlinedText style={styles.name}>{friendHandle(f)}</OutlinedText>
            {f.buzz && <RarityIcon rarity={f.buzz} size={30} />}
          </View>
          <View style={[styles.chip, { backgroundColor: rarity.color }]}><Text style={styles.chipText}>{rarity.label}</Text></View>
        </>
      ),
      face: (w, h) => (
        <>
          {art && <Pic source={art.on} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />}
          <RarityFrame rarity={f.buzz ?? 'common'} width={w} height={h} radius={w / 2} stroke={5} badge={false} />
          {f.buzz && <RarityIcon rarity={f.buzz} size={22} style={styles.buzz} testID={`buzz-${id}`} />}
        </>
      ),
      info: <><TipLines lines={lines} size={16} /><Explained texts={lines.map((l) => l.text)} size={14} /></>,
      why: applyPackWhy(save, i, []),
    };
  });

  // the one you follow flies into its place in your bar, once it's really yours (hidden there until then)
  const followed = useRef<Rect | null>(null);
  const had = useRef(save);
  useLayoutEffect(() => {
    const was = had.current;
    had.current = save;
    const from = followed.current;
    if (was === save || !from) return;
    followed.current = null;
    const i = was.friends.length;
    if (i >= save.friends.length) return setAway('friend', i, false);
    playFx({ kind: 'get', id: save.friends[i], from: spotIn(from), lift: true, to: { kind: 'friend', i } });
  }, [save]);
  const follow = (i: number, from: Rect) => {
    followed.current = from;
    if (useFx.getState().on) setAway('friend', had.current.friends.length, true);
    onUse(i, []);
  };
  const room = Math.max(0, runBalance(save).friends.slots - save.friends.filter(friendOf).length);
  return <PackStories {...p} items={items} verb={tr('Follow')} what={tr('friends')} taken={tr('All followed')} leaves="fades" round room={room} full={tr('Full')} onTake={follow} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { color: '#fff', fontSize: 27, lineHeight: 35 },
  chip: { ...stickerSm, alignSelf: 'flex-start', borderRadius: 10, paddingHorizontal: 9, paddingVertical: 1 },
  chipText: { color: INK, fontFamily: FONT.black, fontSize: 13, lineHeight: 18 },
  buzz: { position: 'absolute', bottom: 5, alignSelf: 'center' },
});
