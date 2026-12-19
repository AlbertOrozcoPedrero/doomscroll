import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/** Android's back button / back gesture does what the screen's ‹ does (instead of closing the app). */
export function useHardwareBack(onBack: () => void) {
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);
}
