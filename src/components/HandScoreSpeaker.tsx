/**
 * The scoring hand's girl (HandScoreLayer speakerOf): her sticker peeks out from behind the posts while the hand counts. It
 * pops as it changes (half the target, all of it), her words in a burst next to her.
 */
import { useEffect, useMemo } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { ChibiShadow } from './Character';
import { CHIBI } from './characterArt.generated';
import type { Speaker } from './HandScoreLayer';
import { Pic } from './Pic';
import { SpeechBubble } from './SpeechBubble';

/** how much of her is behind the posts */
const HIDDEN = 0.22;

/** `floor`: the top edge of the posts, from the bottom of the screen · `room`: how tall she can be over it */
export function SpeakerSticker({ sp, floor, room }: { sp: Speaker; floor: number; room: number }) {
  const v = useMemo(() => new Animated.Value(0), [sp.girl, sp.mood]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    Animated.spring(v, { toValue: 1, friction: 5, tension: 140, useNativeDriver: false }).start();
  }, [v]);
  const art = CHIBI[sp.girl]?.[sp.mood];
  if (!art) return null;
  const box = Math.round(room / (1 - HIDDEN));
  const from = sp.mood === 'hello' ? 0.5 : 0.75;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="hand-score-speaker">
      <Animated.View style={[s.chibi, { width: box, height: box, bottom: floor - box * HIDDEN, transform: [{ translateY: sp.mood === 'hello' ? v.interpolate({ inputRange: [0, 1], outputRange: [box * 0.7, 0] }) : 0 }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [from, 1] }) }] }]}>
        <ChibiShadow id={sp.girl} mood={sp.mood} width={box} height={box} />
        <Pic source={art} style={{ width: box, height: box }} fit="contain" testID={`hand-score-chibi-${sp.girl}-${sp.mood}`} />
      </Animated.View>
    </View>
  );
}

/** Her words, next to her, over the posts' top edge */
export function SpeakerWords({ sp, floor, room, screenW }: { sp: Speaker; floor: number; room: number; screenW: number }) {
  const v = useMemo(() => new Animated.Value(0), [sp.girl, sp.mood]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    Animated.spring(v, { toValue: 1, friction: 5, tension: 140, useNativeDriver: false }).start();
  }, [v]);
  if (!sp.en) return null;
  const left = 8 + Math.round(room);
  return <SpeechBubble text={sp.en} shout={sp.mood === 'jackpot'} v={v} left={left} bottom={floor - 74} maxWidth={screenW - left - 8} testID="hand-score-line" />;
}

const s = StyleSheet.create({
  chibi: { position: 'absolute', left: 8 },
});
