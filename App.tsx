import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AdHost } from './src/ads/AdHost';
import { newRun } from './src/game/economy';
import { applyResult } from './src/game/engine';
import { ensureShop, installApp, reorderApps, reorderFriends } from './src/game/shop';
import { loadSave, writeSave } from './src/game/storage';
import { NightResult, SaveData } from './src/game/types';
import { HomeScreen } from './src/screens/HomeScreen';
import { NightScreen } from './src/screens/NightScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { WeekScreen } from './src/screens/WeekScreen';
import { skipNight } from './src/game/run';
import { colors } from './src/theme';

type Screen = { name: 'home' } | { name: 'week' } | { name: 'night'; key: number } | { name: 'summary'; result: NightResult; first: boolean };

export default function App() {
  const [save, setSave] = useState<SaveData | null>(null);
  const saveRef = useRef<SaveData | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });

  // Web is only for quick testing: stop the page itself from bouncing/scrolling.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    for (const el of [document.documentElement, document.body]) {
      el.style.overflow = 'hidden';
      el.style.overscrollBehavior = 'none';
    }
  }, []);

  const update = useCallback((next: SaveData) => {
    saveRef.current = next;
    setSave(next);
    writeSave(next);
  }, []);

  useEffect(() => {
    loadSave().then((s) => {
      // A finished run waits for "New run" on the summary; if the app was closed there, start fresh.
      const loaded = s.runOver || s.runWon ? newRun(s) : s;
      const skippedLast = loaded.history[loaded.history.length - 1] === 'skipped';
      update(skippedLast ? loaded : ensureShop(loaded));
      // The very first night (and every new run) starts straight away: no shop before you've played.
      if (!loaded.firstNightDone || loaded.day === 1) setScreen({ name: 'night', key: Date.now() });
      // After a skip there's no shop: back to the week overview.
      else if (skippedLast) setScreen({ name: 'week' });
    });
  }, [update]);

  const startNewRun = () => {
    update(ensureShop(newRun(saveRef.current!)));
    setScreen({ name: 'night', key: Date.now() });
  };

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
          <HomeScreen save={save} update={update} onStart={() => setScreen({ name: 'week' })} onNewRun={startNewRun} />
        )}
        {screen.name === 'week' && (
          <WeekScreen
            save={save}
            onPlay={() => setScreen({ name: 'night', key: Date.now() })}
            onSkip={() => update(skipNight(saveRef.current!))}
          />
        )}
        {screen.name === 'night' && (
          <NightScreen
            key={screen.key}
            save={save}
            onReorderApps={(order) => update(reorderApps(saveRef.current!, order))}
            onInstallApp={(appId, replaceIndex) => update(installApp(saveRef.current!, appId, replaceIndex))}
            onReorderFriends={(order) => update(reorderFriends(saveRef.current!, order))}
            onFinish={(result) => {
              const cur = saveRef.current!;
              const first = cur.day === 1;
              // Bank the night immediately so quitting on the summary loses nothing.
              const next = applyResult(cur, result);
              update(next.runOver || next.runWon ? next : ensureShop(next));
              setScreen({ name: 'summary', result, first });
            }}
          />
        )}
        {screen.name === 'summary' && (
          <SummaryScreen
            result={screen.result}
            save={save}
            isFirstNight={screen.first}
            onContinue={() => setScreen({ name: 'home' })}
            onNewRun={startNewRun}
          />
        )}
      </View>
      <AdHost />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
});
