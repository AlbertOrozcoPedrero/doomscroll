import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LocationScene } from './src/components/scenes/LocationScene';
import { isLocationId } from './src/game/locations';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AdHost } from './src/ads/AdHost';
import { FxLayer } from './src/components/FxLayer';
import { ScreenWipe } from './src/components/ScreenWipe';
import { PopoverLayer } from './src/components/Popover';
import { loadSave, writeSave } from './src/game/storage';
import { FeedScreen, scrollsOn } from './src/screens/FeedScreen';
import { MenuScreen } from './src/screens/MenuScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { persistRun, useRunStore } from './src/state/runStore';
import { colors } from './src/theme';

// only the characters the game uses (scripts/subset-fonts.ts): whole, they're 3.6 MB each, and the game opens once they're in
const FONTS = { MPLUSRounded1c_800ExtraBold: require('./assets/fonts/MPLUSRounded1c_800ExtraBold.ttf'), MPLUSRounded1c_900Black: require('./assets/fonts/MPLUSRounded1c_900Black.ttf') };

// Web testing only: ?scene=bus&time=morning&weather=rainy shows a location scene on its own (animated).
const SCENE_PREVIEW = Platform.OS === 'web' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;

export default function App() {
  if (SCENE_PREVIEW?.get('scene')) return <ScenePreview q={SCENE_PREVIEW} />;
  return <Game />;
}

function ScenePreview({ q }: { q: URLSearchParams }) {
  const { width, height } = useWindowDimensions();
  const loc = q.get('scene');
  return (
    <LocationScene
      location={isLocationId(loc) ? loc : 'bed'}
      width={width}
      height={height}
      time={q.get('time') === 'morning' ? 'morning' : 'night'}
      weather={(['clear', 'cloudy', 'rainy', 'stormy'] as const).find((w) => w === q.get('weather')) ?? 'clear'}
      animate={q.get('still') !== '1'}
    />
  );
}

function Game() {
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
    loadSave().then((s) => run().hydrate(s));
    return () => {
      stop();
    };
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
      {/* (a run has the whole screen: your clout is where the phone shows its battery) */}
      <StatusBar style="light" hidden={screen.name !== 'menu'} />
      <PopoverLayer style={styles.root}>
        <ScreenWipe at={screen} seamless={scrollsOn}>
        {(screen) => (
        <>
        {screen.name === 'menu' && (
          <MenuScreen save={save} canContinue={run().canContinue()} onContinue={() => run().resume()} onNewRun={(c) => run().newRun(c)} onAbandon={() => run().abandon()} onPracticeEvent={(id) => run().practiceEvent(id)} openEvents={screen.events} />
        )}
        {(screen.name === 'night' || screen.name === 'payout' || screen.name === 'home' || screen.name === 'round') && <FeedScreen at={screen} save={save} />}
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
        </>
        )}
        </ScreenWipe>
      </PopoverLayer>
      <FxLayer />
      <AdHost />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
});
