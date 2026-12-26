import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { BedroomStage } from '../components/BedroomStage';
import { LockScreen } from '../components/LockScreen';
import { NightResult, SaveData } from '../game/types';
import { HomeScreen } from './HomeScreen';

/**
 * After "Wake up": morning, always in your bed. You open your eyes and grab the phone, which zooms in on its lock screen:
 * what the night paid (`result`; none: straight into the shop). Unlock it for the shop. Tap anywhere to skip the animation.
 */
export function MorningScreen({ save, result, onStart, onAwake }: { save: SaveData; result?: NightResult; onStart: () => void; onAwake?: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const [phase, setPhase] = useState<'intro' | 'playing'>('intro');
  const [locked, setLocked] = useState(!!result);
  return (
    <View style={{ flex: 1 }} testID={phase === 'intro' ? 'morning-intro' : undefined}>
      <BedroomStage
        width={W}
        height={H}
        time="morning"
        // you always wake up in bed (the locations' morning scenes exist but aren't shown for now)
        location="bed"
        phase={phase}
        splash={!locked}
        onIntroDone={() => {
          setPhase('playing');
          onAwake?.();
        }}
        onOutroDone={() => {}}
      >
        {locked ? <LockScreen save={save} result={result!} up={phase === 'playing'} onUnlock={() => setLocked(false)} /> : <HomeScreen save={save} onStart={onStart} />}
      </BedroomStage>
    </View>
  );
}
