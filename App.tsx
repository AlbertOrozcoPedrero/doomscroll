import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { buyTagPerk, buyUpgrade, shiftTypeBias, unfollow } from './src/game/economy';
import { applyResult } from './src/game/engine';
import { loadSave, resetSave, writeSave } from './src/game/storage';
import { NightResult, SaveData } from './src/game/types';
import { HomeScreen } from './src/screens/HomeScreen';
import { NightScreen } from './src/screens/NightScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { colors } from './src/theme';

type Screen = { name: 'home' } | { name: 'night'; key: number } | { name: 'summary'; result: NightResult; first: boolean };

export default function App() {
  const [save, setSave] = useState<SaveData | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });

  // Web is only for quick testing: stop the page itself from bouncing/scrolling.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    for (const el of [document.documentElement, document.body]) {
      el.style.overflow = 'hidden';
      el.style.overscrollBehavior = 'none';
    }
  }, []);

  useEffect(() => {
    loadSave().then((s) => {
      setSave(s);
      // The very first night starts straight away: no shop before you've played.
      if (!s.firstNightDone) setScreen({ name: 'night', key: Date.now() });
    });
  }, []);

  const update = useCallback((next: SaveData) => {
    setSave(next);
    writeSave(next);
  }, []);

  if (!save) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.root}>
        {screen.name === 'home' && (
          <HomeScreen
            save={save}
            onBuy={(id) => update(buyUpgrade(save, id))}
            onBias={(type, dir) => update(shiftTypeBias(save, type, dir))}
            onPerk={(tag) => update(buyTagPerk(save, tag))}
            onUnfollow={(id) => update(unfollow(save, id))}
            onDifficulty={(difficulty) => update({ ...save, difficulty })}
            onStart={() => setScreen({ name: 'night', key: Date.now() })}
            onReset={async () => {
              const fresh = await resetSave();
              setSave(fresh);
              setScreen({ name: 'night', key: Date.now() });
            }}
          />
        )}
        {screen.name === 'night' && (
          <NightScreen
            key={screen.key}
            save={save}
            onFinish={(result) => {
              const first = !save.firstNightDone;
              // Bank the night immediately so quitting on the summary loses nothing.
              update(applyResult(save, result));
              setScreen({ name: 'summary', result, first });
            }}
          />
        )}
        {screen.name === 'summary' && (
          <SummaryScreen result={screen.result} isFirstNight={screen.first} onContinue={() => setScreen({ name: 'home' })} />
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
});
