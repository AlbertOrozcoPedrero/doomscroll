/**
 * The guided run over the game (its steps: state/guide.ts): what a step is about stays lit while the rest goes dark, with its
 * message next to it, and only what it asks for can be touched. `sheet`: the one drawn inside the feed's drawer (a Modal is
 * above everything else). At the end, its last page.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BASE } from '../game/balance';
import { characterOf } from '../game/characters';
import { Rect, rectOf } from '../state/fx';
import { endGuide, GUIDE, guideDid, guideSpots, postReady, useGuide } from '../state/guide';
import { FONT, OutlinedText } from './AnimeText';
import { Chibi } from './Character';
import { Icon } from './Icons';
import { keyed } from './keyWords';
import { Pressable } from './Pressable';
import { Backdrop, S, sticker, StickerButton } from './Sticker';
import { tr } from '../i18n';

/** how often it looks where things are: they scroll, fly in and leave */
const LOOK_MS = 90;
/** the room round what's lit, and from it to its message */
const PAD = 7;
const GAP = 16;
const DARK = 'rgba(10,5,26,0.62)';

const near = (a: Rect, b: Rect) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h) < 3;

/** Where the first of these that's on screen is, once it's still (null: none yet) */
function useLit(spots: string[] | undefined, step: number | null, root: React.RefObject<React.ComponentRef<typeof View> | null>) {
  const { width: W, height: H } = useWindowDimensions();
  const [lit, setLit] = useState<{ step: number | null; id: string; at: Rect } | null>(null);
  const key = spots?.join();
  useEffect(() => {
    if (!key) return;
    let here = true;
    let last: { id: string; at: Rect } | null = null;
    const look = async () => {
      const [id, ref] = key.split(',').map((x) => [x, guideSpots.get(x)] as const).find(([, r]) => r?.current) ?? [];
      const [r, o] = await Promise.all([ref ? rectOf(ref) : null, rectOf(root)]);
      if (!here) return;
      const at = r && { ...r, x: r.x - (o?.x ?? 0), y: r.y - (o?.y ?? 0) };
      const seen = !!at && at.x + at.w / 2 > 0 && at.x + at.w / 2 < W && at.y + at.h / 2 > 0 && at.y + at.h / 2 < H;
      const now = seen && id ? { id, at } : null;
      const still = !!now && !!last && last.id === now.id && near(last.at, now.at);
      last = now;
      setLit((l) => (!still ? (l && now?.id === l.id && near(l.at, now.at) ? l : null) : l?.step === step && l.id === now!.id && near(l.at, now!.at) ? l : { step, ...now! }));
    };
    const t = setInterval(() => void look(), LOOK_MS);
    return () => {
      here = false;
      clearInterval(t);
    };
  }, [key, step, W, H, root]);
  // (never one step's place under another's message)
  return key && lit?.step === step ? lit : null;
}

export function GuideLayer({ sheet }: { sheet?: boolean }) {
  const { step, seen } = useGuide();
  const { height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const root = useRef<React.ComponentRef<typeof View>>(null);
  const now = step === null ? undefined : GUIDE[step];
  const lit = useLit(now?.spots, step, root);
  if (step === null) return null;
  if (!now) return sheet ? null : <GuideEnd />;
  if (!!now.sheet !== !!sheet) return null;
  const ready = postReady(now, seen) && (!now.spots || !!lit);
  // until it's ready, nothing can be touched (the feed asks `lets` by itself, and a swipe can start early)
  const shut = !now.act || !!now.only;
  const r = ready && lit && !now.bare ? { x: lit.at.x - PAD, y: lit.at.y - PAD, w: lit.at.w + PAD * 2, h: lit.at.h + PAD * 2 } : null;
  const below = !!r && r.y + r.h / 2 < H / 2;
  const place = r ? (below ? { top: r.y + r.h + GAP } : { bottom: H - r.y + GAP }) : sheet ? { bottom: insets.bottom + 24 } : { top: insets.top + (now.bare ? 84 : 196) };
  return (
    <View ref={root} collapsable={false} style={StyleSheet.absoluteFill} pointerEvents="box-none" testID={sheet ? 'guide-sheet' : 'guide'}>
      {r ? (
        <>
          <Dark style={{ top: 0, left: 0, right: 0, height: Math.max(0, r.y) }} shut={shut} />
          <Dark style={{ top: r.y + r.h, left: 0, right: 0, bottom: 0 }} shut={shut} />
          <Dark style={{ top: r.y, left: 0, width: Math.max(0, r.x), height: r.h }} shut={shut} />
          <Dark style={{ top: r.y, left: r.x + r.w, right: 0, height: r.h }} shut={shut} />
          <View pointerEvents="none" style={[styles.ring, { left: r.x - 3, top: r.y - 3, width: r.w + 6, height: r.h + 6 }]} testID="guide-lit" />
        </>
      ) : (
        shut && !sheet && <Dark style={[StyleSheet.absoluteFill, styles.clear]} shut />
      )}
      {ready && now.tap && <Pressable style={StyleSheet.absoluteFill} onPress={() => guideDid('tap')} accessibilityRole="button" accessibilityLabel={tr('Next')} testID="guide-tap" />}
      {ready && lit?.id !== (now.quiet ?? '') && <Bubble key={step} step={step} text={now.text()} tap={now.tap} place={place} />}
    </View>
  );
}

/** Part of what isn't lit. `shut`: it takes the touches, so they do nothing */
const Dark = ({ style, shut }: { style: object; shut: boolean }) => <View style={[styles.dark, style]} pointerEvents={shut ? 'auto' : 'none'} onStartShouldSetResponder={() => shut} />;

function Bubble({ step, text, tap, place }: { step: number; text: string; tap?: boolean; place: { top?: number; bottom?: number } }) {
  const v = useRef(new Animated.Value(process.env.NODE_ENV === 'test' ? 1 : 0)).current;
  useEffect(() => {
    const a = Animated.spring(v, { toValue: 1, friction: 7, tension: 110, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <Animated.View style={[styles.bubble, place, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]} pointerEvents="box-none" testID={`guide-step-${step + 1}`}>
      {/* (a tap on it is a tap on what's under it) */}
      <View pointerEvents="none"><Text style={styles.text} testID="guide-text">{keyed(text)}</Text></View>
      <View style={styles.foot} pointerEvents="box-none">
        <Pressable onPress={() => endGuide()} hitSlop={12} accessibilityRole="button" testID="guide-skip">
          <Text style={styles.skip}>{tr('Skip')}</Text>
        </Pressable>
        {tap && <View style={styles.next} pointerEvents="none"><Icon name="back" size={17} color="#fff" shadow={false} /></View>}
      </View>
    </Animated.View>
  );
}

function GuideEnd() {
  const insets = useSafeAreaInsets();
  const { height: H } = useWindowDimensions();
  return (
    <View style={[styles.end, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]} testID="guide-end">
      <Backdrop />
      <View style={styles.endBody}>
        <Chibi id={characterOf({}).id} mood="win" height={Math.min(300, Math.round(H * 0.34))} />
        <OutlinedText style={styles.endTitle}>{tr('Now you know how to play')}</OutlinedText>
        <Text style={styles.endText}>{keyed(tr`In a real run nobody tells you what to do. Beat all ${BASE.run.rounds} bosses to win.`)}</Text>
      </View>
      <View style={styles.endButtons}>
        <StickerButton label={tr('New run')} onPress={() => endGuide(true)} testID="guide-new-run" />
        <StickerButton kind="dark" label={tr('Main menu')} onPress={() => endGuide()} testID="guide-menu" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dark: { position: 'absolute', backgroundColor: DARK },
  clear: { backgroundColor: 'transparent' },
  ring: { position: 'absolute', borderRadius: 14, borderWidth: 3, borderColor: S.gold, boxShadow: '0px 0px 14px 3px rgba(255,210,63,0.6)' },
  bubble: { ...sticker, position: 'absolute', left: 16, right: 16, maxWidth: 420, alignSelf: 'center', borderRadius: 18, backgroundColor: S.box, paddingHorizontal: 16, paddingTop: 13, paddingBottom: 9 },
  text: { color: '#fff', fontFamily: FONT.heavy, fontSize: 16, lineHeight: 22 },
  foot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 26, marginTop: 4 },
  skip: { color: S.soft, fontFamily: FONT.heavy, fontSize: 13, lineHeight: 18 },
  next: { width: 26, height: 26, borderRadius: 13, backgroundColor: S.pink, alignItems: 'center', justifyContent: 'center', transform: [{ scaleX: -1 }] },
  end: { ...StyleSheet.absoluteFill, paddingHorizontal: 20, backgroundColor: S.night[2] },
  endBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  endTitle: { color: '#fff', fontSize: 28, lineHeight: 36, textAlign: 'center' },
  endText: { color: '#fff', fontFamily: FONT.heavy, fontSize: 17, lineHeight: 25, textAlign: 'center' },
  endButtons: { gap: 14 },
});
