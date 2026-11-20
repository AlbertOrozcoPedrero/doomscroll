import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AdHost } from './src/ads/AdHost';
import { loadSave, writeSave } from './src/game/storage';
import { HomeScreen } from './src/screens/HomeScreen';
import { MenuScreen } from './src/screens/MenuScreen';
import { MorningScreen } from './src/screens/MorningScreen';
import { NightScreen } from './src/screens/NightScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { WeekScreen } from './src/screens/WeekScreen';
import { persistRun, useRunStore } from './src/state/runStore';
import { colors } from './src/theme';
import { onTourFinish } from './src/tour/tour';
import { TourOverlay } from './src/tour/TourOverlay';

export default function App() {
  const save = useRunStore((s) => s.save);
  const screen = useRunStore((s) => s.screen);
  const run = useRunStore.getState;

  // Web is only for quick testing: stop the page itself from bouncing/scrolling.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    for (const el of [document.documentElement, document.body]) {
      el.style.overflow = 'hidden';
      el.style.overscrollBehavior = 'none';
    }
  }, []);

  // Load once, then write every change of the save to storage.
  useEffect(() => {
    const stop = persistRun(writeSave);
    loadSave().then((s) => run().hydrate(s));
    onTourFinish((choice) => run().endDemo(choice));
    return () => {
      stop();
      onTourFinish(null);
    };
  }, [run]);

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
        {screen.name === 'menu' && (
          <MenuScreen save={save} canContinue={run().canContinue()} onContinue={() => run().resume()} onNewRun={(d) => run().newRun(d)} onAbandon={() => run().abandon()} onDemo={() => run().startDemo()} />
        )}
        {screen.name === 'home' && !screen.morning && <HomeScreen save={save} onStart={() => run().toWeek()} />}
        {screen.name === 'home' && screen.morning && <MorningScreen save={save} onStart={() => run().toWeek()} />}
        {screen.name === 'week' && <WeekScreen save={save} onPlay={() => run().playNight()} onSkip={() => run().skipNight()} onExit={() => run().toMenu()} />}
        {screen.name === 'night' && <NightScreen key={screen.key} save={save} onFinish={(r) => run().bankNight(r)} onExit={() => run().toMenu()} />}
        {screen.name === 'summary' && (
          <SummaryScreen
            result={screen.result}
            save={save}
            isFirstNight={screen.first}
            onContinue={() => run().toHome()}
            onMenu={() => run().toMenu()}
            onNewRun={() => run().newRun()}
          />
        )}
        <TourOverlay layer="root" />
      </View>
      <AdHost />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
});
