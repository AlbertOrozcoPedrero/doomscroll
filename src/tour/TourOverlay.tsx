/**
 * The tour's coach mark: dims the screen, cuts a hole around the step's target and swallows every
 * touch outside it, with a text bubble above or below. Swipe steps don't block (the night store
 * already lets only the swipe through). Render one with layer="root" at the app root and one with
 * layer="modal" inside every sheet / modal, so steps inside a sheet are covered too.
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { IconText } from '../components/Icons';
import { RichText } from '../components/Chips';
import { colors } from '../theme';
import { currentStep, finishTour, measureTarget, nextStep, Rect, TourLayer, TOUR_STEPS, useTour } from './tour';

const PAD = 8;
const DIM = 'rgba(0,0,0,0.62)';

export function TourOverlay({ layer }: { layer: TourLayer }) {
  const { width: W, height: H } = useWindowDimensions();
  const active = useTour((s) => s.active);
  const index = useTour((s) => s.index);
  const scene = useTour((s) => s.scene);
  const step = active ? currentStep() : null;
  const shown = !!step && step.scene === scene && (step.layer ?? 'root') === layer;
  const [rect, setRect] = useState<Rect | null>(null);

  // follow the target (it can move: sheets slide in, posts animate)
  useEffect(() => {
    setRect(null);
    if (!shown || !step?.target) return;
    let alive = true;
    const poll = () => measureTarget(step.target!).then((r) => alive && setRect((old) => (same(old, r) ? old : r)));
    poll();
    const id = setInterval(poll, 250);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [shown, index, step]);

  if (!shown || !step) return null;
  const swipeStep = step.wait === 'swipe';
  const hole = rect ? { x: rect.x - PAD, y: rect.y - PAD, w: rect.w + PAD * 2, h: rect.h + PAD * 2 } : null;
  const tap = step.wait === 'tap' && !step.final;
  // the bubble goes where there's more room
  const below = hole ? hole.y + hole.h / 2 < H / 2 : false;
  const bubbleStyle = swipeStep && !hole
    ? { bottom: H * 0.18 }
    : hole
      ? below
        ? { top: Math.min(H - 200, hole.y + hole.h + 12) }
        : { bottom: Math.min(H - 200, H - hole.y + 12) }
      : { top: H * 0.36 };

  const progress = `${index + 1} / ${TOUR_STEPS.length}`;
  const bubble = (
    <View style={[styles.bubble, bubbleStyle]} pointerEvents="box-none" testID={`tour-step-${step.id}`}>
      {step.title && <Text style={styles.title}>{step.title}</Text>}
      {step.text.includes('🧠') ? <RichText text={step.text} size={16} /> : <IconText style={styles.text}>{step.text}</IconText>}
      {step.final ? (
        <View style={styles.finalRow}>
          <Pressable style={[styles.btn, styles.primary]} onPress={() => finishTour('newRun')} testID="tour-new-run">
            <Text style={styles.btnText}>New run</Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={() => finishTour('keep')} testID="tour-keep">
            <Text style={styles.btnText}>Keep playing demo</Text>
          </Pressable>
          <Pressable style={styles.btn} onPress={() => finishTour('menu')} testID="tour-menu">
            <Text style={styles.btnText}>Main menu</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.footer}>
          <Text style={styles.hint}>{tap ? 'Tap to continue' : swipeStep ? 'Swipe up ↑' : ''}</Text>
          <Text style={styles.hint}>{progress}</Text>
          <Pressable onPress={() => finishTour('keep')} hitSlop={10} testID="tour-skip">
            <Text style={styles.skip}>Skip tour</Text>
          </Pressable>
        </View>
      )}
    </View>
  );

  // swipe steps: no dim, nothing blocked (the store only lets the swipe through)
  if (swipeStep) {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="tour-overlay">
        {hole && <View pointerEvents="none" style={[styles.ring, { left: hole.x, top: hole.y, width: hole.w, height: hole.h }]} />}
        {bubble}
      </View>
    );
  }

  // tap steps (and the final card): one layer over everything
  if (tap || step.final || !hole) {
    return (
      <View style={StyleSheet.absoluteFill} testID="tour-overlay">
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: hole ? 'transparent' : DIM }]} onPress={tap ? nextStep : undefined} testID="tour-tap">
          {hole && <Dim hole={hole} W={W} H={H} />}
        </Pressable>
        {hole && <View pointerEvents="none" style={[styles.ring, { left: hole.x, top: hole.y, width: hole.w, height: hole.h }]} />}
        {bubble}
      </View>
    );
  }

  // action steps: four blocking panels around the hole; only the hole reaches the app
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="tour-overlay">
      <Dim hole={hole} W={W} H={H} blocking />
      <View pointerEvents="none" style={[styles.ring, { left: hole.x, top: hole.y, width: hole.w, height: hole.h }]} />
      {bubble}
    </View>
  );
}

/** Dark panels around the hole. `blocking`: they swallow touches. */
function Dim({ hole, W, H, blocking }: { hole: Rect; W: number; H: number; blocking?: boolean }) {
  const panels = [
    { left: 0, top: 0, width: W, height: Math.max(0, hole.y) },
    { left: 0, top: hole.y + hole.h, width: W, height: Math.max(0, H - hole.y - hole.h) },
    { left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.h },
    { left: hole.x + hole.w, top: hole.y, width: Math.max(0, W - hole.x - hole.w), height: hole.h },
  ];
  return (
    <>
      {panels.map((p, i) =>
        blocking ? (
          <Pressable key={i} style={[styles.panel, p]} onPress={() => {}} />
        ) : (
          <View key={i} pointerEvents="none" style={[styles.panel, p]} />
        ),
      )}
    </>
  );
}

const same = (a: Rect | null, b: Rect | null) => (!a || !b ? a === b : Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.w - b.w) < 1 && Math.abs(a.h - b.h) < 1);


const styles = StyleSheet.create({
  panel: { position: 'absolute', backgroundColor: DIM },
  ring: { position: 'absolute', borderRadius: 14, borderWidth: 2.5, borderColor: '#ffd23f' },
  bubble: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: '#1e1838',
    borderRadius: 18,
    padding: 14,
    gap: 6,
    borderWidth: 1.5,
    borderColor: colors.accent2,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 12,
  },
  title: { color: '#ffd23f', fontSize: 13, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' },
  text: { color: '#fff', fontSize: 16, fontWeight: '700', lineHeight: 22 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  hint: { color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '700' },
  skip: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontWeight: '800', textDecorationLine: 'underline' },
  finalRow: { gap: 8, marginTop: 8 },
  btn: { borderRadius: 22, paddingVertical: 12, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  primary: { backgroundColor: colors.accent },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 15 },
});
