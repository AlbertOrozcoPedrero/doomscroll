/**
 * How to Play: the guided demo button and 8 short rule cards. Numbers come from balance.ts.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from './BottomSheet';
import { RichText } from './Chips';
import { IconText } from './Icons';
import { BASE } from '../game/balance';
import { colors } from '../theme';

const b = BASE;
export const HOW_TO_PLAY: { icon: string; title: string; text: string }[] = [
  { icon: '🎯', title: 'The goal', text: `Scroll every night until you fall asleep or your phone dies. Earn tonight's 🧠 target or the run ends. Survive ${b.run.weeks} weeks to win.` },
  { icon: '👀', title: 'Seen and Like', text: 'Every post gives 🧠 when it appears ([see]) and when you like it ([like]). Likes are limited per night.' },
  { icon: '🔋', title: 'Battery and sleep', text: `Swipes use battery; posts make you sleepy. Go to sleep on purpose for a bonus and a full battery: the sleepier you are, the bigger it gets (up to +${Math.round(b.night.goSleepBonus[b.night.goSleepBonus.length - 1].pct * 100)}%). Falling asleep or a dead phone gives no bonus.` },
  { icon: '❤️', title: 'Actions', text: 'Like · Share with a friend of that category (your mum takes any post, 🧠 only) · Report (less of it tonight) · Save (show it later) · Follow (its posts come back).' },
  { icon: '🔗', title: 'Combos and rarity', text: `Some likes start a combo on the next posts of a category. Rare ×${b.rarity.rareMult}, Viral ×${b.rarity.viralMult}.` },
  { icon: '🫂', title: 'Friends, apps, items', text: 'Friends and apps are always on (apps apply top to bottom). Items are one-use, during a night. Shares (and some likes) give extras: less sleepiness, a boost on the next post of a category, an item or even a free pack. Rare and viral posts give better ones.' },
  { icon: '🛒', title: 'The shop', text: 'Every morning: Account upgrades, Feed tweaks, Category upgrades, Friends, Items, and packs. The 🧠 you earn is banked for the shop only: every night starts again from 0.' },
  { icon: '🎮', title: 'Playable ads', text: `Some ads are minigames. Playing gives a small reward; win to pick ${b.playables.winPicks} of ${b.playables.winOffers} free offers, lose and you pay a penalty. Practice them from the main menu.` },
  { icon: '⚠️', title: 'Weeks and bosses', text: 'Saturday has a minor boss, Sunday a real one. Normal nights can be skipped for a reward.' },
];

export function HowToPlay({ visible, onClose, onDemo }: { visible: boolean; onClose: () => void; onDemo: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="how-to-play">
      <View style={{ gap: 12, paddingBottom: 16 }}>
        <Text style={styles.title}>How to play</Text>
        <Pressable style={styles.demo} onPress={onDemo} testID="play-demo">
          <IconText style={styles.demoText}>▶ Play the guided demo</IconText>
          <Text style={styles.demoSub}>One Saturday night, step by step · ~5 min · your run is not touched</Text>
        </Pressable>
        {HOW_TO_PLAY.map((c) => (
          <View key={c.title} style={styles.card}>
            <IconText style={styles.cardTitle}>{`${c.icon} ${c.title}`}</IconText>
            <RichText text={c.text} size={14} />
          </View>
        ))}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontWeight: '900', fontSize: 22 },
  demo: { backgroundColor: colors.accent, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', gap: 2 },
  demoText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  demoSub: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 12, gap: 4 },
  cardTitle: { color: colors.text, fontWeight: '900', fontSize: 15 },
});
