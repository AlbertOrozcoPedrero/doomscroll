import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorCatcher } from './src/components/ErrorScreen';
import { FxLayer } from './src/components/FxLayer';
import { GuideLayer } from './src/components/GuideLayer';
import { ScreenWipe } from './src/components/ScreenWipe';
import { PopoverLayer } from './src/components/Popover';
import { justOpened } from './src/game/difficulty';
import { loadRun, writeSave } from './src/game/storage';
import { FeedScreen, scrollsOn } from './src/screens/FeedScreen';
import { MenuScreen } from './src/screens/MenuScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { persistRun, useRunStore } from './src/state/runStore';
import { watchCloud } from './src/state/cloud';
import { errorsAt } from './src/state/errors';
import { endGuide } from './src/state/guide';
import { watchPremium } from './src/state/premium';
import { watchRuns } from './src/state/runs';
import { loadVotes } from './src/state/votes';
import { colors } from './src/theme';

// only the characters the game uses (scripts/subset-fonts.ts): whole, they're 3.6 MB each, and the game opens once they're in
const FONTS = { MPLUSRounded1c_800ExtraBold: require('./assets/fonts/MPLUSRounded1c_800ExtraBold.ttf'), MPLUSRounded1c_900Black: require('./assets/fonts/MPLUSRounded1c_900Black.ttf'), Caveat_700Bold: require('./assets/fonts/Caveat_700Bold.ttf') };

errorsAt(() => {
  const { screen, record } = useRunStore.getState();
  return { screen: screen.name, run: record?.id };
});

export default function App() {
  const save = useRunStore((s) => s.save);
  const screen = useRunStore((s) => s.screen);
  const run = useRunStore.getState;
  // the feed's anime type (components/AnimeText); a font that fails to load falls back to the system font
  const [fontsLoaded, fontError] = useFonts(FONTS);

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
    const stops = [stop, watchPremium()];
    loadRun().then(({ save, ...going }) => {
      run().hydrate(save, going);
      stops.push(watchCloud());
      void watchRuns().then((stop) => stops.push(stop));
    });
    void loadVotes();
    return () => stops.forEach((f) => f());
  }, [run]);

  if (!save || (!fontsLoaded && !fontError)) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <ErrorCatcher onMenu={() => (endGuide(), run().toMenu())}>
      {/* (a run has the whole screen: your clout is where the phone shows its battery) */}
      <StatusBar style="light" hidden={screen.name !== 'menu'} />
      <PopoverLayer style={styles.root}>
        <ScreenWipe at={screen} seamless={scrollsOn}>
        {(screen) => (
        <>
        {screen.name === 'menu' && (
          <MenuScreen save={save} starting={screen.newRun} canContinue={run().canContinue()} onContinue={() => run().resume()} onNewRun={(c, difficulty) => run().newRun(c, difficulty)} onAbandon={() => run().abandon()} />
        )}
        {(screen.name === 'night' || screen.name === 'payout' || screen.name === 'home' || screen.name === 'round') && <FeedScreen at={screen} save={save} />}
        {screen.name === 'summary' && (
          <SummaryScreen
            result={screen.result}
            save={save}
            isFirstNight={screen.first}
            onContinue={() => run().toHome()}
            onMenu={() => run().toMenu()}
            // (one just opened: picking it is up to you)
            onNewRun={() => (justOpened(save) ? run().toMenu(true) : run().newRun())}
          />
        )}
        </>
        )}
        </ScreenWipe>
      </PopoverLayer>
      <FxLayer />
      <GuideLayer />
      </ErrorCatcher>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
});
