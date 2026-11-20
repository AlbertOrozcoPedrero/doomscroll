import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { BedroomStage } from '../components/BedroomStage';
import { SaveData } from '../game/types';
import { HomeScreen } from './HomeScreen';

/**
 * After "Wake up": morning, always in your bed (the night itself happens in the run's location). You open your eyes, grab the phone and it zooms
 * into the shop. Tap anywhere to skip. The shop is the phone's screen the whole time, so
 * nothing re-mounts when the animation ends.
 */
export function MorningScreen({ save, onStart, onAwake }: { save: SaveData; onStart: () => void; onAwake?: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const [phase, setPhase] = useState<'intro' | 'playing'>('intro');
  return (
    <View style={{ flex: 1 }} testID={phase === 'intro' ? 'morning-intro' : undefined}>
      <BedroomStage
        width={W}
        height={H}
        time="morning"
        // you always wake up in bed (the locations' morning scenes exist but aren't shown for now)
        location="bed"
        phase={phase}
        onIntroDone={() => {
          setPhase('playing');
          onAwake?.();
        }}
        onOutroDone={() => {}}
      >
        <HomeScreen save={save} onStart={onStart} tourReady={phase === 'playing'} />
      </BedroomStage>
    </View>
  );
}
