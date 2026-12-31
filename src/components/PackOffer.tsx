/**
 * The offers that aren't a card, each what it is on a phone: the object pack is a parcel from Amazin', the friend pack is
 * friend requests, the feed pack is a pile of blurred posts, the dark web pack is a chat with somebody, the Algorithm pack is
 * your algorithm's settings. Their pictures: scripts/offer-art.ts
 */
import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { CHARACTER_MAP } from '../game/characters';
import { packKind, rollObjectPack } from '../game/objectPack';
import { rngFor } from '../game/rng';
import type { ObjectPackKind, ObjectPackSize, SaveData } from '../game/types';
import { tr } from '../i18n';
import { FONT, INK } from './AnimeText';
import { BLURRED, BLURRED_POSTS, PARCEL, PARCEL_SHAPE } from './offerArt.generated';
import { Pic } from './Pic';
import { S, sticker, stickerSm } from './Sticker';

const W = 148;
export const PARCEL_H = Math.round(W / PARCEL_SHAPE);

/** a barcode's bars and gaps, in px */
const BARS = [2, 1, 1, 2, 3, 1, 1, 1, 2, 2, 1, 1, 3, 2, 1, 1, 2, 1, 1, 2, 1, 1, 3, 1, 2, 2, 1, 1, 2, 1, 3, 1, 1, 2, 2];

/** The parcel, what's in it on its label (`count`: "1/3") */
export function Parcel({ count, art = PARCEL, children }: { count: string; /** its picture, if not the closed one's (BoxOpen) */ art?: number; children?: ReactNode }) {
  return (
    <View style={{ width: W }}>
      <Pic source={art} style={{ width: W, height: PARCEL_H }} testID="parcel" />
      <View style={styles.label}>
        <Text style={styles.labelName}>{tr('Objects')}</Text>
        <Text style={styles.labelCount}>{count}</Text>
        <View style={styles.bars}>
          {BARS.map((w, i) => <View key={i} style={{ width: w, backgroundColor: i % 2 ? undefined : INK }} />)}
        </View>
      </View>
      {children}
    </View>
  );
}

/** where the faces are (x, y, size): the ones behind first */
export const FACE_SPOTS = [[37, 18, 74], [1, 33, 58], [89, 33, 58], [27, 0, 46], [75, 0, 46]] as const;
/** What picks an offer's faces: others in every pack of every run, the same ones while it's on offer and as it flies to be opened */
export const facesSeed = (save: { seed: number }, offerId: string) => `${save.seed}-${offerId}`;
/** The faces of an offer's requests: anybody, not the friends inside, and too blurred to know who */
export function requestFaces(seed: string, n: number): number[] {
  const rng = rngFor('requests', seed);
  const left = [...BLURRED];
  return Array.from({ length: Math.min(n, FACE_SPOTS.length) }, () => left.splice(Math.floor(rng() * left.length), 1)[0]);
}

/** where the posts of the pile are, and how far they lean: the ones in front first */
const POST_SPOTS = [
  { x: 41, y: 3, w: 66, h: 86, turn: -2 },
  { x: 9, y: 14, w: 60, h: 78, turn: -13 },
  { x: 79, y: 14, w: 60, h: 78, turn: 13 },
  { x: 2, y: 30, w: 52, h: 68, turn: -27 },
  { x: 94, y: 30, w: 52, h: 68, turn: 27 },
];
export const POST_R = 12;
/** The posts of an offer's pile (places in BLURRED_POSTS): random ones */
export function pilePosts(seed: string, n: number): number[] {
  const rng = rngFor('pile', seed);
  const left = BLURRED_POSTS.map((_, i) => i);
  return Array.from({ length: Math.min(n, POST_SPOTS.length) }, () => left.splice(Math.floor(rng() * left.length), 1)[0]);
}
/** An offer's seed. A feed pack's: one whose pile has nobody who is in the posts inside (nor their pair), so it gives nothing away */
export function offerSeed(save: SaveData, o: { id: string; size: ObjectPackSize; kind?: ObjectPackKind }): string {
  const seed = facesSeed(save, o.id);
  if (packKind(o) !== 'posts') return seed;
  const who = new Set((rollObjectPack(save, o.id, o.size, 'posts').cards ?? []).flatMap((c) => {
    const id = c.pic?.replace(/-\d+$/, '') ?? '';
    return [id, CHARACTER_MAP[id]?.pair ?? id];
  }));
  for (let k = 0; ; k++) if (k > 500 || !pilePosts(`${seed}-${k}`, POST_SPOTS.length).some((i) => who.has(BLURRED_POSTS[i].who))) return `${seed}-${k}`;
}

/** What's blurred on an offer, and where (the ones in front first): they fly to the open pack's carousel (FacesIn) */
export const offerSpots = (kind: 'friends' | 'posts') => (kind === 'posts' ? POST_SPOTS : FACE_SPOTS.map(([x, y, size]) => ({ x, y, w: size, h: size, turn: 0 })));
export const offerPics = (kind: 'friends' | 'posts', seed: string, n: number) => (kind === 'posts' ? pilePosts(seed, n).map((i) => BLURRED_POSTS[i].art) : requestFaces(seed, n));

/** New posts: a pile of as many blurred ones as the pack has, and how many of them you can add (`count`: "1/3") */
export function PostPile({ count, seed, children }: { count: string; seed: string; children?: ReactNode }) {
  const [picks, of] = count.split('/');
  return (
    <View style={{ width: W }}>
      <View style={{ height: 94 }}>
        {offerPics('posts', seed, Number(of)).map((art, i) => ({ art, at: POST_SPOTS[i] })).reverse().map(({ art, at }) => (
          <View key={art} style={[styles.face, { left: at.x, top: at.y, width: at.w, height: at.h, borderRadius: POST_R, overflow: 'hidden', transform: [{ rotate: `${at.turn}deg` }] }]}>
            <Pic source={art} style={{ width: '100%', height: '100%' }} testID="pile-post" />
          </View>
        ))}
      </View>
      <View style={styles.bubble}>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{tr`Add ${picks} of ${of}`}</Text>
      </View>
      {children}
    </View>
  );
}

/** the dark web's colours */
export const DARK = { bg: '#07100b', bar: '#10241a', line: '#2c6b48', text: '#8dffb0', pink: '#ff3d7f', blue: '#4fe3ff' };
export const DEAL_H = 143;

/** Whoever sells on the dark web: a hood and two eyes */
export function Hood({ size }: { size: number }) {
  const cloak = 'M8 60C8 44 14 40 15 28 16 14 23 7 30 7s14 7 15 21c1 12 7 16 7 32z';
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60">
      <Circle cx={30} cy={30} r={30} fill="#17352a" />
      <Path d={cloak} fill={DARK.pink} transform="translate(-2 0)" />
      <Path d={cloak} fill={DARK.blue} transform="translate(2 0)" />
      <Path d={cloak} fill="#26313a" />
      <Path d="M20 30c0-9 4-15 10-15s10 6 10 15-4 14-10 14-10-5-10-14z" fill="#050807" />
      <Path d="M23 28l5 2.5M37 28l-5 2.5" stroke={DARK.text} strokeWidth={2.6} strokeLinecap="round" />
    </Svg>
  );
}
export function Lock({ size, open, color = DARK.text }: { size: number; open?: boolean; color?: string }) {
  return (
    <Svg width={size} height={size * 1.15} viewBox="0 0 20 23">
      <Path d={open ? 'M5 10V6a5 5 0 0 1 9.5-2' : 'M5 10V7a5 5 0 0 1 10 0v3'} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />
      <Rect x={1.5} y={10} width={17} height={12} rx={3} fill={color} />
      <Circle cx={10} cy={16} r={2} fill={DARK.bg} />
    </Svg>
  );
}
/** An old screen's lines, over all of it */
export function ScanLines() {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs><Pattern id="scan" width={5} height={5} patternUnits="userSpaceOnUse"><Rect width={5} height={2} fill={DARK.text} opacity={0.05} /></Pattern></Defs>
      <Rect width="100%" height="100%" fill="url(#scan)" />
    </Svg>
  );
}
/** what they say (`count`: "1/3") */
export const dealWords = (count: string) => {
  const [picks, of] = count.split('/');
  return tr`I have ${of}. Take ${picks}.`;
};

/** Strong objects nobody else sells: a chat with nobody you know */
export function Deal({ count, children }: { count: string; children?: ReactNode }) {
  return (
    <View style={{ width: W }}>
      <View style={styles.deal} testID="deal">
        <View style={styles.dealBar}>
          <Hood size={32} />
          <Text style={styles.dealName} numberOfLines={1}>{tr('Unknown')}</Text>
          <Lock size={14} />
        </View>
        <View style={styles.dealSays}><Text style={styles.dealText}>{dealWords(count)}</Text></View>
      </View>
      {children}
    </View>
  );
}

/** your algorithm's settings' colours (`off`: a slider you can't move) */
export const TUNE = { bg: '#1b2c5e', bar: '#2a4391', track: '#0b1433', on: '#6ab7ff', off: '#4d5a80', offKnob: '#8b95b3' };
export const TUNE_H = 143;
/** how far along each slider is, by how many there are */
const SLID: Record<number, number[]> = { 3: [0.38, 0.7, 0.24], 5: [0.3, 0.66, 0.44, 0.78, 0.2] };
/** the ones lit: as many as you can pick, the rest are greyed out */
export const litSliders = (picks: number, of: number): number[] => (picks === 1 ? [Math.floor(of / 2)] : Array.from({ length: picks }, (_, i) => Math.round(((i + 0.5) * of) / picks - 0.5)));

export function TuneIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round">
      <Path d="M3 7h18M3 17h18" />
      <Circle cx={15} cy={7} r={3.5} fill={TUNE.bg} />
      <Circle cx={8} cy={17} r={3.5} fill={TUNE.bg} />
    </Svg>
  );
}

/** Levels for your hits: your algorithm's settings, a slider for each one in the pack, only as many lit as you can pick (`count`: "1/3") */
export function Tuner({ count, children }: { count: string; children?: ReactNode }) {
  const [picks, of] = count.split('/').map(Number);
  const lit = litSliders(picks, of);
  const knob = of > 3 ? 12 : 16;
  const w = W - 36;
  return (
    <View style={{ width: W }}>
      <View style={styles.tuner} testID="tuner">
        <View style={styles.tunerBar}>
          <TuneIcon size={19} />
          <Text style={styles.dealName} numberOfLines={1}>{tr('Algorithm')}</Text>
        </View>
        <View style={styles.sliders}>
          {Array.from({ length: of }, (_, i) => {
            const on = lit.includes(i);
            const x = (w - knob) * (SLID[of]?.[i] ?? 0.5);
            return (
              <View key={i} style={{ width: w, height: knob, justifyContent: 'center' }} testID={on ? 'slider-on' : 'slider-off'}>
                <View style={[styles.track, { width: w }]} />
                <View style={[styles.track, { position: 'absolute', width: x + knob / 2, backgroundColor: on ? TUNE.on : TUNE.off }]} />
                <View style={[styles.knob, { left: x, width: knob, height: knob, borderRadius: knob / 2, backgroundColor: on ? '#fff' : TUNE.offKnob }]} />
              </View>
            );
          })}
        </View>
        <Text style={styles.tunerText} numberOfLines={1} adjustsFontSizeToFit>{tr`Level up ${picks} of ${of}`}</Text>
      </View>
      {children}
    </View>
  );
}

/** Friends to follow: the blurred faces of as many as the pack has, and how many of them you can follow (`count`: "1/3") */
export function Requests({ count, seed, children }: { count: string; seed: string; children?: ReactNode }) {
  const [picks, of] = count.split('/');
  const faces = requestFaces(seed, Number(of));
  return (
    <View style={{ width: W }}>
      <View style={{ height: 94 }}>
        {faces.map((f, i) => ({ f, at: FACE_SPOTS[i] })).reverse().map(({ f, at: [left, top, size] }) => (
          <View key={f} style={[styles.face, { left, top, width: size, height: size, borderRadius: size / 2 }]}>
            <Pic source={f} style={{ width: '100%', height: '100%', borderRadius: size / 2 }} testID="request-face" />
          </View>
        ))}
      </View>
      <View style={styles.bubble}>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{tr`Follow ${picks} of ${of}`}</Text>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  // (over the picture's blank label)
  label: { position: 'absolute', left: W * 0.156, width: W * 0.686, top: PARCEL_H * 0.354, height: PARCEL_H * 0.406, alignItems: 'center', justifyContent: 'center' },
  labelName: { color: INK, fontFamily: FONT.black, fontSize: 12, lineHeight: 15 },
  labelCount: { color: INK, fontFamily: FONT.black, fontSize: 23, lineHeight: 26 },
  bars: { flexDirection: 'row', height: 9, marginTop: 2 },

  face: { ...stickerSm, position: 'absolute', backgroundColor: S.dark },
  bubble: { ...sticker, height: 49, marginHorizontal: 1, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, paddingBottom: 4 },
  deal: { ...sticker, height: DEAL_H, marginHorizontal: 1, borderRadius: 17, backgroundColor: DARK.bg, overflow: 'hidden' },
  dealBar: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: DARK.bar, borderBottomWidth: 1.5, borderBottomColor: DARK.line },
  dealName: { flex: 1, color: '#fff', fontFamily: FONT.black, fontSize: 13, lineHeight: 17 },
  dealSays: { alignSelf: 'flex-start', maxWidth: 112, marginTop: 8, marginLeft: 8, borderWidth: 1.5, borderColor: DARK.text, borderRadius: 14, borderBottomLeftRadius: 4, backgroundColor: DARK.bar, paddingHorizontal: 10, paddingVertical: 5 },
  dealText: { color: DARK.text, fontFamily: FONT.black, fontSize: 13.5, lineHeight: 17 },
  tuner: { ...sticker, height: TUNE_H, marginHorizontal: 1, borderRadius: 17, backgroundColor: TUNE.bg, overflow: 'hidden' },
  tunerBar: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 9, paddingVertical: 6, backgroundColor: TUNE.bar },
  sliders: { flex: 1, justifyContent: 'space-evenly', alignItems: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: TUNE.track },
  knob: { position: 'absolute', borderWidth: 2, borderColor: INK },
  tunerText: { color: '#fff', fontFamily: FONT.black, fontSize: 13, lineHeight: 17, textAlign: 'center', marginHorizontal: 6, marginBottom: 5 },
  title: { color: '#1f1244', fontFamily: FONT.black, fontSize: 13.5, lineHeight: 18 },
});
