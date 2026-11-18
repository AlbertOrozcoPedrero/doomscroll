import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { buyUpgrade } from './src/game/economy';
import { applyResult } from './src/game/engine';
import { loadSave, resetSave, writeSave } from './src/game/storage';
import { NightResult, SaveData, UpgradeId } from './src/game/types';
import { HomeScreen } from './src/screens/HomeScreen';
import { NightScreen } from './src/screens/NightScreen';
import { SummaryScreen } from './src/screens/SummaryScreen';
import { colors } from './src/theme';

type Screen = { name: 'home' } | { name: 'night' } | { name: 'summary'; result: NightResult };

export default function App() {
  const [save, setSave] = useState<SaveData | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });

  useEffect(() => {
    loadSave().then(setSave);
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
            onBuy={(id: UpgradeId) => update(buyUpgrade(save, id))}
            onStart={() => setScreen({ name: 'night' })}
            onDismissTutorial={() => update({ ...save, tutorialDone: true })}
            onReset={async () => setSave(await resetSave())}
          />
        )}
        {screen.name === 'night' && (
          <NightScreen
            save={save}
            onFinish={(result) => {
              // Bank the night immediately so quitting on the summary screen loses nothing.
              update(applyResult(save, result));
              setScreen({ name: 'summary', result });
            }}
          />
        )}
        {screen.name === 'summary' && (
          <SummaryScreen result={screen.result} onContinue={() => setScreen({ name: 'home' })} />
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
});
