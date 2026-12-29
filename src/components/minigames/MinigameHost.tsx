/**
 * Runs one minigame full screen: intro (rules + what's at stake) → its fake ad → the game → result.
 * Used by playable ads in the night and by the main menu's practice screen (`stakes` left out).
 */
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentType, useRef, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Pressable } from '../Pressable';
import type { Balance } from '../../game/balance';
import { MINIGAME_MAP } from '../../game/minigames';
import { colors } from '../../theme';
import { RichText } from '../Chips';
import { Icon, IconName } from '../Icons';
import { BathAd, BathTime } from './BathTime';
import { BoardingAd, FinalBoarding } from './FinalBoarding';
import { AD_S, AdProps, AdWords, Player, useLoop } from './kit';
import { OrderAd, OrderUp } from './OrderUp';
import type { MinigameProps } from './registry';
import { SkipBeat, SkipBeatAd } from './SkipBeat';
import { tr } from '../../i18n';

/** Every game's component, by id (add a new game here and in src/game/minigames.ts), and the ad it opens with */
export const MINIGAME_COMPONENTS: Record<string, ComponentType<MinigameProps>> = { skipBeat: SkipBeat, bath: BathTime, orderUp: OrderUp, boarding: FinalBoarding };
export const MINIGAME_ADS: Record<string, ComponentType<AdProps>> = { skipBeat: SkipBeatAd, bath: BathAd, orderUp: OrderAd, boarding: BoardingAd };

/** What a playable ad gives / costs, as chip text */
export interface Stakes {
  play: string;
  lose: string;
}

interface Props {
  visible: boolean;
  gameId: string;
  /** the run's balance */
  b: Balance;
  /** Leave out for practice (nothing at stake) */
  stakes?: Stakes;
  /** who you play as and whose posts you see (who's in the game) */
  player?: Player;
  /** null = left before playing */
  onDone: (won: boolean | null) => void;
}

export function MinigameHost({ visible, gameId, b, stakes, player, onDone }: Props) {
  return (
    <Modal visible={visible} animationType="fade" onRequestClose={() => {}}>
      {visible && <Body gameId={gameId} b={b} stakes={stakes} player={player} onDone={onDone} />}
    </Modal>
  );
}

/** The fake ad before the game: somebody playing it badly. A tap skips it. */
function Ad({ gameId, b, onDone }: { gameId: string; b: Balance; onDone: () => void }) {
  const Play = MINIGAME_ADS[gameId];
  const t = useRef(0);
  useLoop((dt) => {
    t.current += dt;
    if (t.current < AD_S) return;
    onDone();
    return true;
  }, []);
  return (
    <Pressable style={StyleSheet.absoluteFill} onPress={onDone} testID="game-ad-skip">
      <Play b={b} t={t.current} />
      <AdWords t={t.current} />
    </Pressable>
  );
}

function Body({ gameId, b, stakes, player, onDone }: Omit<Props, 'visible'>) {
  const def = MINIGAME_MAP[gameId];
  const Game = MINIGAME_COMPONENTS[gameId];
  const [phase, setPhase] = useState<'intro' | 'ad' | 'playing' | 'won' | 'lost'>('intro');
  // a new key restarts the game (practice: "Play again")
  const [round, setRound] = useState(0);
  if (!def || !Game) return null;
  const win = tr`Pick ${b.playables.winPicks} of ${b.playables.winOffers} free offers`;
  const Row = ({ icon, label, text, color }: { icon: IconName; label: string; text: string; color?: string }) => (
    <View style={styles.row}>
      <Icon name={icon} size={20} color={color} />
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={{ flex: 1 }}>
        <RichText text={text} size={15} iconTypes />
      </View>
    </View>
  );
  return (
    <View style={styles.fill} testID="minigame">
      <LinearGradient colors={def.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {phase === 'playing' && <Game key={round} b={b} player={player} onEnd={(won) => setPhase(won ? 'won' : 'lost')} />}
      {phase === 'ad' && <Ad gameId={gameId} b={b} onDone={() => setPhase('playing')} />}
      {phase !== 'playing' && phase !== 'ad' && (
        <View style={styles.center}>
          <View style={styles.card}>
            {phase === 'intro' ? (
              <>
                <View style={{ alignItems: 'center' }}>
                  <Icon name={def.glyph} size={56} color="#fff" strokeWidth={1.8} />
                </View>
                <Text style={styles.title}>{def.name}</Text>
                <RichText text={def.rules(b)} size={16} iconTypes center />
                {stakes ? (
                  <View style={styles.rows}>
                    <Row icon="tap" label={tr('Play')} text={stakes.play} />
                    <Row icon="trophy" label={tr('Win')} text={win} color={colors.gold} />
                    <Row icon="skull" label={tr('Lose')} text={stakes.lose} color={colors.danger} />
                  </View>
                ) : (
                  <Text style={styles.note}>{tr('Practice: same rules, nothing at stake.')}</Text>
                )}
                <Pressable style={styles.btn} onPress={() => setPhase('ad')} testID="game-start">
                  <Text style={styles.btnText}>{tr('Start')}</Text>
                </Pressable>
                <Pressable style={styles.link} onPress={() => onDone(null)} testID="game-cancel">
                  <Text style={styles.linkText}>{stakes ? tr('Not now') : tr('Back')}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Icon name={phase === 'won' ? 'trophy' : 'skull'} size={64} color={phase === 'won' ? colors.gold : colors.danger} />
                <Text style={styles.title} testID="game-result">
                  {phase === 'won' ? tr('You won!') : tr('You lost')}
                </Text>
                {stakes ? (
                  <View style={styles.rows}>
                    <Row icon="tap" label={tr('Play')} text={stakes.play} />
                    {phase === 'won' ? <Row icon="trophy" label={tr('Win')} text={win} color={colors.gold} /> : <Row icon="skull" label={tr('Lose')} text={stakes.lose} color={colors.danger} />}
                  </View>
                ) : null}
                {!stakes && (
                  <Pressable
                    style={styles.btn}
                    onPress={() => {
                      setRound((r) => r + 1);
                      setPhase('playing');
                    }}
                    testID="game-again"
                  >
                    <Text style={styles.btnText}>{tr('Play again')}</Text>
                  </Pressable>
                )}
                <Pressable style={stakes ? styles.btn : styles.link} onPress={() => onDone(phase === 'won')} testID="game-done">
                  <Text style={stakes ? styles.btnText : styles.linkText}>{stakes ? (phase === 'won' ? tr('Pick your prize') : tr('Continue')) : tr('Back')}</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 380, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 26, padding: 22, alignItems: 'center', gap: 12 },
  title: { color: '#fff', fontSize: 28, fontWeight: '900' },
  rows: { alignSelf: 'stretch', gap: 10, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowLabel: { color: '#fff', fontSize: 15, fontWeight: '800', width: 42 },
  note: { color: colors.textDim, fontSize: 14, textAlign: 'center' },
  btn: { alignSelf: 'stretch', backgroundColor: colors.accent, borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  btnText: { color: '#fff', fontSize: 18, fontWeight: '900' },
  link: { paddingVertical: 8 },
  linkText: { color: colors.textDim, fontSize: 15, fontWeight: '700' },
});
