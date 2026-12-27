/**
 * Your clout, the same on every screen of a run: top right, level with the night's dopamine (Hud). The posts, what they
 * paid, the shop and its packs, the three targets. Always the same chip. While the feed scrolls from one to the next, each page's own goes away
 * and FeedScreen's stays where it is (`CloutStill`), so it never moves.
 */
import { createContext, ReactNode, useContext } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useCloutPlace } from '../state/fx';
import { colors } from '../theme';
import { CloutCount } from './CountUp';
import { FONT } from './AnimeText';
import { Clout } from './Icons';
import { S, stickerSm } from './Sticker';

/**
 * The device status bar is hidden, so on notch / Dynamic Island iPhones this row sits up in the "ears" beside the cutout
 * (like the real status bar), and only what's under it goes below the safe area.
 */
export const EARS_TOP = 14;
export const STATUS_H = 26;
export const hasEars = (topInset: number) => topInset >= 44;
export const statusTop = (topInset: number) => (hasEars(topInset) ? EARS_TOP : topInset + 4);
/** from the screen's sides (pulled in from the rounded corners) */
export const STATUS_PAD = 18;

/** true: the feed is scrolling, the pages' own don't show */
export const CloutStill = createContext(false);

function Count({ value, gained = 0, testID }: { value: number; gained?: number; testID?: string }) {
  return (
    <>
      <Clout size={17} />
      <CloutCount value={value} color={colors.gold} style={styles.clout} testID={testID} />
      {gained > 0 && <Text style={styles.gain} testID="hud-clout-tonight">+{gained}</Text>}
    </>
  );
}

/** `gained`: what tonight has paid so far, next to it. Clout flies here (state/fx.ts) */
export function CloutSpot({ value, gained, testID = 'balance' }: { value: number; gained?: number; testID?: string }) {
  const ref = useCloutPlace();
  const still = useContext(CloutStill);
  return (
    <View style={[styles.row, still && { opacity: 0 }]} ref={ref} collapsable={false} testID={testID}>
      <Count value={value} gained={gained} />
    </View>
  );
}

/** The row at the top of a screen: `children` on the left */
export function StatusRow({ topInset, style, children }: { topInset: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <View style={[styles.status, hasEars(topInset) && { paddingHorizontal: 14 }, style]}>{children}</View>;
}

/** The one that stays while the pages scroll under it */
export function StillClout({ topInset, value, gained }: { topInset: number; value: number; gained?: number }) {
  return (
    <View style={[styles.still, { top: statusTop(topInset) }]} pointerEvents="none" testID="clout-still">
      <StatusRow topInset={topInset}>
        <View />
        <View style={styles.row}>
          <Count value={value} gained={gained} />
        </View>
      </StatusRow>
    </View>
  );
}

const styles = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: STATUS_H },
  still: { position: 'absolute', left: STATUS_PAD, right: STATUS_PAD },
  // the chip (its numbers have no line height of their own: this font's digits are in the middle of its natural line)
  row: { ...stickerSm, flexDirection: 'row', alignItems: 'center', gap: 5, height: STATUS_H, borderRadius: STATUS_H / 2, paddingHorizontal: 9, backgroundColor: S.box },
  clout: { color: colors.gold, fontFamily: FONT.heavy, fontSize: 16, includeFontPadding: false, fontVariant: ['tabular-nums'] },
  gain: { color: colors.gold, fontFamily: FONT.heavy, fontSize: 13, includeFontPadding: false },
});
