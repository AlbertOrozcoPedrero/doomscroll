/**
 * The offers that aren't a card, each what it is on a phone: the object pack is a parcel from Amazin', the friend pack is
 * friend requests. (The other kinds are still a packet: PackFace, in FriendShop.) Their pictures: scripts/offer-art.ts
 */
import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { rngFor } from '../game/rng';
import { tr } from '../i18n';
import { FONT, INK } from './AnimeText';
import { BLURRED, PARCEL, PARCEL_SHAPE } from './offerArt.generated';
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
  title: { color: '#1f1244', fontFamily: FONT.black, fontSize: 13.5, lineHeight: 18 },
});
