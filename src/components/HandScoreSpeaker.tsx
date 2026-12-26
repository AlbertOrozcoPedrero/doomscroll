/** The scoring hand's girl saying her line (HandScoreLayer girlSpeaks): her chibi pops up bottom left, her words in a burst up and to her right */
import { Animated, StyleSheet, View } from 'react-native';
import { ChibiShadow } from './Character';
import { CHIBI } from './characterArt.generated';
import type { Speaker } from './HandScoreLayer';
import { Pic } from './Pic';
import { SpeechBubble } from './SpeechBubble';

export function SpeakerLook({ sp, screenW, screenH }: { sp: Speaker | null; screenW: number; screenH: number }) {
  if (!sp) return null;
  const art = CHIBI[sp.girl]?.[sp.mood];
  if (!art) return null;
  const box = Math.round(Math.min(screenW * 0.42, screenH * 0.28));
  // her words: a burst up and to the right of her, a little over her (it is drawn on top of her)
  const bubbleLeft = 8 + Math.round(box * 0.55);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} testID="hand-score-speaker">
      <Animated.View style={[s.chibi, { width: box, height: box, opacity: sp.v.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ translateY: sp.v.interpolate({ inputRange: [0, 1], outputRange: [box * 0.4, 0] }) }, { scale: sp.v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }]}>
        <ChibiShadow id={sp.girl} mood={sp.mood} width={box} height={box} />
        <Pic source={art} style={{ width: box, height: box }} fit="contain" testID={`hand-score-chibi-${sp.girl}-${sp.mood}`} />
      </Animated.View>
      <SpeechBubble text={sp.en} shout={sp.mood === 'jackpot'} v={sp.v} left={bubbleLeft} bottom={24 + Math.round(box * 0.74)} maxWidth={screenW - bubbleLeft - 8} testID="hand-score-line" />
    </View>
  );
}

const s = StyleSheet.create({
  chibi: { position: 'absolute', left: 8, bottom: 24, zIndex: 210 },
});
