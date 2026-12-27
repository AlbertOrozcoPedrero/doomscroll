import { useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { BedroomStage } from '../components/BedroomStage';
import { roomOf } from '../components/scenes/RoomScene';
import { LockScreen } from '../components/LockScreen';
import { characterOf } from '../game/characters';
import { NightResult, SaveData } from '../game/types';
import { useStagePlace } from '../state/fx';
import { HomeScreen } from './HomeScreen';

/**
 * After "Wake up": morning, always in your own bedroom. You open your eyes and grab the phone, which zooms in on its lock screen:
 * what the night paid (`result`; none: straight into the shop). Unlock it for the shop. Tap anywhere to skip the animation.
 */
export function MorningScreen({ save, result, onStart, onAwake }: { save: SaveData; result?: NightResult; onStart: () => void; onAwake?: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const [phase, setPhase] = useState<'intro' | 'playing'>('intro');
  const [locked, setLocked] = useState(!!result);
  // (what you buy flies to where your bar is now, not to where it was before the phone zoomed in)
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  useStagePlace(rootRef);
  return (
    <View ref={rootRef} collapsable={false} style={{ flex: 1 }} testID={phase === 'intro' ? 'morning-intro' : undefined}>
      <BedroomStage
        width={W}
        height={H}
        time="morning"
        // you always wake up in bed (the locations' morning scenes exist but aren't shown for now)
        location="bed"
        room={roomOf(characterOf(save).id)}
        phase={phase}
        who={characterOf(save).who}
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
