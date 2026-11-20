import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { BedroomStage } from '../components/BedroomStage';
import { SaveData } from '../game/types';
import { locationOf } from '../game/locations';
import { HomeScreen } from './HomeScreen';

/**
 * After "Wake up": morning wherever the run happens (bed, bathroom, bus). You open your eyes, grab the phone and it zooms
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
        location={locationOf(save).id}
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
