/**
 * A still frame of each minigame, for the background of the minigames screen: a moment of the ad it opens with, so it
 * looks exactly like the real thing mid-game.
 */
import { StyleSheet, View } from 'react-native';
import type { Balance } from '../../game/balance';
import { MINIGAME_ADS } from './MinigameHost';

/** seconds into its ad */
const AT: Record<string, number> = { skipBeat: 0, bath: 1.2, orderUp: 0.6, boarding: 0.2 };

export function MinigamePreview({ id, b }: { id: string; b: Balance }) {
  const Frame = MINIGAME_ADS[id];
  if (!Frame) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none" testID={`preview-${id}`}>
      <Frame b={b} t={AT[id]} still />
    </View>
  );
}
