/**
 * An open object pack (objectPack.ts), full screen: the packet on top (how many objects you can still use: 1/3,
 * 1/5, 2/5) with Skip, the pack's objects in a row, the posts it drew from your feed below, and Use.
 *
 * Pick an object and posts in any order. Tap an object: it's picked (the others shrink and dim) and a tooltip says
 * what it does; each object says how many posts it takes ("up to 3"). Posts stay at full brightness: a pink ring
 * and a check mark the picked ones. Use is on only when the object can take the posts picked (engine:
 * applyPackWhy); otherwise it says what's missing. With a pick left the pack stays open: the object used gets a
 * tick and the posts it changed a green ring. Skip always closes the pack.
 *
 * The posts look as in the feed: their picture (a plain post or an ad has none: its category's colours and icon),
 * the rarity's frame, the filter on the picture and the hashtag's sticker.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TYPE_MAP } from '../game/content';
import { FILTERS } from '../game/deck';
import { runBalance } from '../game/locations';
import { maxPosts, mostPosts, packObjectText, packPosts, packSize, picksLeft, applyPackWhy } from '../game/objectPack';
import { OBJECT_MAP, objectLabel } from '../game/objects';
import { DeckCard, SaveData } from '../game/types';
import { RARITY } from '../theme';
import { RichText } from './Chips';
import { C, GRADIENT } from './FriendShop';
import { FilterLook, filterColors } from './FilterLook';
import { Icon, TypeIcon } from './Icons';
import { Pic } from './Pic';
import { PICS } from './postArt.generated';
import { FilterLayer, hashtag, RarityFrame, SEAL_COLOR } from './PostLook';

const PAD = 16;
const GAP = 8;
const POST_H = 150;
const OK_GREEN = '#3ddc84';
const PINK = '#ff3d7f';

/** A post drawn from your feed, as the feed shows it (small) */
function PackPost({ card, width, on, changed, selectable, onPress }: { card: DeckCard; width: number; on: boolean; changed: boolean; selectable: boolean; onPress: () => void }) {
  const t = TYPE_MAP[card.type];
  const art = card.pic ? PICS[card.pic] : undefined;
  const label = `${art !== undefined ? '' : card.type === 'ads' ? 'An ' : 'A plain '}${t.label} post${card.rarity !== 'common' ? `, ${card.rarity}` : ''}${card.seal ? `, ${hashtag(card.seal)}` : ''}${card.filter ? `, ${FILTERS[card.filter].name}` : ''}`;
  return (
    <Pressable
      onPress={onPress}
      disabled={!selectable}
      style={[styles.post, { width }, on ? styles.postOn : changed ? styles.postChanged : null]}
      testID={`pack-post-${card.id}`}
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
    >
      <View style={[StyleSheet.absoluteFill, styles.postClip]}>
        {art !== undefined ? (
          <>
            <Pic source={art} style={StyleSheet.absoluteFill} />
            <FilterLayer filter={card.filter} art={art} width={width} height={POST_H} badge={false} />
          </>
        ) : (
          // a plain post (or an ad): its category's colours and icon, as in your feed
          <LinearGradient colors={filterColors(card.filter, t.colors[0])} style={[StyleSheet.absoluteFill, styles.plain]}>
            <FilterLook filter={card.filter} width={width} height={POST_H} still />
            <TypeIcon type={card.type} size={44} strokeWidth={2.2} />
          </LinearGradient>
        )}
        {card.filter && (
          <View style={styles.filterPill}>
            <Text style={styles.filterText}>{FILTERS[card.filter].name}</Text>
          </View>
        )}
        {card.rarity !== 'common' && <RarityFrame rarity={card.rarity} width={width} height={POST_H} radius={12} badgeTop={-8} />}
        <View style={styles.postFoot}>
          <View style={styles.typeDot}>
            <TypeIcon type={card.type} size={13} strokeWidth={2.6} color={t.colors[0][0]} />
          </View>
          {card.seal && (
            <View style={[styles.sticker, { backgroundColor: SEAL_COLOR[card.seal].bg }]}>
              <Text style={[styles.stickerText, { color: SEAL_COLOR[card.seal].ink }]} numberOfLines={1}>{hashtag(card.seal)}</Text>
            </View>
          )}
        </View>
      </View>
      {selectable && (
        <View style={[styles.check, on && { backgroundColor: PINK }]}>
          {on && <Icon name="check" size={14} color="#fff" strokeWidth={3.4} shadow={false} />}
        </View>
      )}
    </Pressable>
  );
}

interface Props {
  save: SaveData;
  onUse: (index: number, postIds: string[]) => void;
  onClose: () => void;
}

export function ObjectPackScreen({ save, onUse, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const b = runBalance(save);
  const pack = save.objectPack!;
  const size = packSize(pack.size, b);
  const objs = pack.objects.map((id) => OBJECT_MAP[id]);
  const posts = packPosts(save);
  const left = picksLeft(save);
  const done = left <= 0;

  const [picked, setPicked] = useState<number | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [tipOpen, setTipOpen] = useState(false);
  const o = picked === null ? null : objs[picked];
  const max = o ? maxPosts(o, b) : mostPosts(b);
  const why = picked === null ? 'Pick an object' : applyPackWhy(save, picked, sel);

  // sizes: 3 objects in a row, or 5 smaller ones
  const n = objs.length;
  const big = n <= 3;
  const cardW = (W - PAD * 2 - GAP * (n - 1)) / n;
  const cardH = big ? 124 : 96;
  const postW = (W - PAD * 2 - GAP * 2) / 3;

  const pickObject = (i: number) => {
    if (done || pack.used.includes(i)) return;
    setPicked(picked === i ? null : i);
    setTipOpen(picked !== i);
  };
  const pickPost = (id: string) => {
    if (done) return;
    if (sel.includes(id)) setSel(sel.filter((x) => x !== id));
    else if (sel.length < mostPosts(b)) setSel([...sel, id]);
  };
  const use = () => {
    if (done) return onClose();
    if (why || picked === null) return;
    onUse(picked, sel);
    setPicked(null);
    setSel([]);
    setTipOpen(false);
  };

  let label: string;
  if (done) label = 'Done';
  else if (!o && !sel.length) label = pack.used.length ? 'Pick your next object' : 'Pick an object and posts';
  else if (!o) label = 'Now pick an object';
  else if (!sel.length) label = max === 1 ? 'Pick 1 post' : `Pick 1 to ${max} posts`;
  else if (why) label = why;
  else label = `Use ${objectLabel(o)} on ${sel.length} post${sel.length > 1 ? 's' : ''}`;
  const on = done || !why;

  const tipCenter = picked === null ? 0 : PAD + picked * (cardW + GAP) + cardW / 2;
  const TIP_W = 240;
  const tipLeft = Math.max(PAD, Math.min(W - PAD - TIP_W, tipCenter - TIP_W / 2));

  return (
    <LinearGradient colors={[C.bgTop, C.bg, C.bg]} locations={[0, 0.34, 1]} style={[styles.root, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 16 }]} testID="object-pack">
      {/* the packet: how many objects you can still use */}
      <View style={styles.head}>
        <LinearGradient colors={['#ffe08a', '#ff7eb3', '#9d7bff']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.packet}>
          <Text style={styles.packetWord}>PACK</Text>
          <Text style={styles.packetCount} testID="pack-count">{left}/{size.objects}</Text>
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Object pack</Text>
          <Text style={[styles.sub, !done && pack.used.length > 0 && { color: C.gold }]}>
            {done ? 'All used' : pack.used.length ? `${left} more object to use` : `Use ${size.picks} of these objects on your posts`}
          </Text>
        </View>
        <Pressable onPress={onClose} style={styles.skip} testID="pack-skip" accessibilityLabel={done ? 'Close the pack' : 'Skip the pack'}>
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      {/* the objects */}
      <View style={[styles.objRow, { height: cardH + 6 }]}>
        {objs.map((x, i) => {
          const used = pack.used.includes(i);
          const isOn = picked === i;
          const m = maxPosts(x, b);
          const over = isOn && sel.length > m;
          return (
            <Pressable
              key={i}
              onPress={() => pickObject(i)}
              style={[
                styles.obj,
                { width: cardW, height: cardH, borderColor: isOn ? PINK : 'transparent' },
                { opacity: used ? 0.35 : picked === null || isOn ? 1 : 0.5, transform: [{ scale: picked === null || isOn ? 1 : 0.88 }] },
              ]}
              testID={`pack-object-${i}`}
              accessibilityLabel={`${objectLabel(x)}, up to ${m} post${m > 1 ? 's' : ''}${used ? ', used' : ''}`}
              accessibilityState={{ selected: isOn, disabled: used || done }}
            >
              <View style={[styles.objPic, big ? styles.objPicBig : styles.objPicSmall, { borderColor: RARITY[x.tier].color }]}>
                {used ? <Icon name="check" size={big ? 28 : 20} color={OK_GREEN} strokeWidth={3} shadow={false} /> : <Text style={{ fontSize: big ? 28 : 20 }}>{x.emoji}</Text>}
              </View>
              <Text style={[styles.objName, !big && { fontSize: 10 }]} numberOfLines={2}>{objectLabel(x)}</Text>
              <Text style={[styles.objLimit, !big && { fontSize: 10 }, { color: used ? OK_GREEN : over ? '#ff6b8a' : C.gold }]}>{used ? 'used' : `up to ${m}`}</Text>
            </Pressable>
          );
        })}
        {o && tipOpen && !done && (
          <Pressable onPress={() => setTipOpen(false)} style={[styles.tip, { top: cardH + 14, left: tipLeft - PAD, width: TIP_W }]} testID="pack-tip">
            <Text style={styles.tipTitle}>{objectLabel(o)}</Text>
            <RichText text={packObjectText(o)} color="#fff" size={13} iconTypes />
            <Text style={styles.tipLimit}>{max === 1 ? 'On 1 post' : `On up to ${max} posts`}</Text>
          </Pressable>
        )}
      </View>

      {/* the posts drawn from your feed */}
      <Text style={styles.section}>From your feed</Text>
      <View style={styles.grid}>
        {posts.map((c) => (
          <PackPost key={c.id} card={c} width={postW} on={sel.includes(c.id)} changed={pack.changed.includes(c.id)} selectable={!done} onPress={() => pickPost(c.id)} />
        ))}
      </View>

      <View style={{ flex: 1 }} />
      <Pressable onPress={use} disabled={!on} style={styles.useWrap} testID="pack-use" accessibilityLabel={label} accessibilityState={{ disabled: !on }}>
        {on ? (
          <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.useFill}>
            <Text style={styles.useText}>{label}</Text>
          </LinearGradient>
        ) : (
          <View style={[styles.useFill, { backgroundColor: '#2a2540' }]}>
            <Text style={[styles.useText, { color: '#8f88a8' }]} numberOfLines={1}>{label}</Text>
          </View>
        )}
      </Pressable>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: PAD, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  packet: { width: 44, height: 58, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  packetWord: { color: '#2a1650', fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  packetCount: { color: '#2a1650', fontSize: 15, fontWeight: '900' },
  title: { color: '#fff', fontSize: 21, fontWeight: '800' },
  sub: { color: '#c9c1e6', fontSize: 13, fontWeight: '600' },
  skip: { height: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: '#c9c1e6', fontWeight: '700', fontSize: 14 },

  objRow: { flexDirection: 'row', gap: GAP, alignItems: 'center', zIndex: 2 },
  obj: { borderRadius: 14, borderWidth: 2, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 4 },
  objPic: { borderRadius: 12, borderWidth: 3, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  objPicBig: { width: 56, height: 56 },
  objPicSmall: { width: 40, height: 40 },
  objName: { color: '#fff', fontWeight: '800', fontSize: 12, textAlign: 'center' },
  objLimit: { fontWeight: '800', fontSize: 12 },
  tip: { position: 'absolute', borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', backgroundColor: 'rgba(20,14,40,0.97)', paddingHorizontal: 12, paddingVertical: 10, gap: 3, zIndex: 5, elevation: 8 },
  tipTitle: { color: '#fff', fontWeight: '800', fontSize: 14 },
  tipLimit: { color: C.gold, fontWeight: '800', fontSize: 12 },

  section: { color: '#fff', fontWeight: '800', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  post: { height: POST_H, borderRadius: 12 },
  postOn: { borderWidth: 3, borderColor: PINK, margin: -3 },
  postChanged: { borderWidth: 3, borderColor: OK_GREEN, margin: -3 },
  postClip: { borderRadius: 12, overflow: 'hidden', backgroundColor: C.card },
  plain: { alignItems: 'center', justifyContent: 'center' },
  filterPill: { position: 'absolute', left: 8, top: 8, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.6)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  filterText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  postFoot: { position: 'absolute', left: 8, right: 36, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  typeDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(15,11,25,0.85)', alignItems: 'center', justifyContent: 'center' },
  sticker: { flexShrink: 1, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, transform: [{ rotate: '-4deg' }] },
  stickerText: { fontSize: 10, fontWeight: '900' },
  check: { position: 'absolute', right: 8, bottom: 8, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#fff', backgroundColor: 'rgba(15,11,25,0.55)', alignItems: 'center', justifyContent: 'center' },

  useWrap: { height: 54, borderRadius: 14, overflow: 'hidden' },
  useFill: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  useText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
