/**
 * How to Play: the guided demo button and short rule cards (one per topic). Numbers come from balance.ts.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from './BottomSheet';
import { RichText } from './Chips';
import { IconText } from './Icons';
import { BASE } from '../game/balance';
import { VOUCHERS_PER_WEEK } from '../game/shop';
import { colors } from '../theme';

const b = BASE;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const maxSleepBonus = b.night.goSleepBonus[b.night.goSleepBonus.length - 1].pct;
export const HOW_TO_PLAY: { icon: string; title: string; text: string }[] = [
  { icon: '🎯', title: 'The goal', text: `Scroll every night until you fall asleep or your phone dies. Hit tonight's 🧠 target or the run ends. Survive ${b.run.weeks} weeks (${b.run.weeks * 7} nights) to win.` },
  { icon: '👀', title: 'What a post gives', text: `Every post gives 🧠 when it shows up [see], when you like it [like] and when you share it [share]. You get ${b.start.likes} likes and ${b.start.shares} share a night to start, so pick the good ones.` },
  b.features.battery || b.features.goSleep
    ? { icon: '🔋', title: 'Battery and sleep', text: `Swipes use battery; posts make you sleepy. Go to sleep on purpose for a bonus and a full battery: the sleepier you are, the bigger it gets (up to +${pct(maxSleepBonus)}). Falling asleep or a dead phone gives no bonus.` }
    : { icon: '😴', title: 'Sleep', text: 'Every post makes you a bit sleepier. When the bar is full you fall asleep and the night ends: reach the target before that.' },
  { icon: '❤️', title: 'Actions', text: `Like · Share with a friend who takes that category · Report: less of that category tonight · Save: it comes back tomorrow night · Follow: its posts keep coming. You start with ${b.start.reports} report and no saves or follows: upgrades add them. A report rules out everything else on the post; a post that came back from last night can't be saved again.` },
  { icon: '🔗', title: 'Combos and rarity', text: `Some likes start a combo: if the next post is that category, it's worth more. Every post is Points × Mult. Rare posts get +${b.editions.rarePoints} Points, Trending +${b.editions.trendingMult} Mult, Viral ×${b.editions.viralXMult} after everything else.` },
  { icon: '🫂', title: 'Friends', text: `Your friends sit in the bar above the feed (up to ${b.friends.slots}). Their effects add up from left to right: drag them to change the order, tap one to see what it does. You start with none: find them in the shop and in packs. Share a post with a friend of its category for a bonus.` },
  { icon: '🎒', title: 'Items', text: 'One use each, from your bag at night (bottom right): more battery, less sleepiness, extra likes, a free pack… Shares, some likes and events can give you items or free packs too.' },
  { icon: '🛒', title: 'Clout and the shop', text: `Dopamine 🧠 is only your score: reach each night's target. Every night you pass pays 👑 clout: ${b.clout.perNight.normal} (${b.clout.perNight.minor} on Saturdays, ${b.clout.perNight.major} on Sundays), +${b.clout.perUnusedLike} for each like you didn't use, and +1 interest for every ${b.clout.interestPer} you hold (max ${b.clout.interestMax}). Spend it in the morning shop: ${b.shop.offers} offers (friends and items) and ${b.shop.packOffers} packs (open one, pick your cards; Boost packs level up a category's posts). Each week also brings ${VOUCHERS_PER_WEEK} vouchers (account upgrades). Refresh re-rolls the offers; packs and vouchers stay.` },
  { icon: '🛏️', title: 'Where you scroll', text: `Each run happens somewhere: bed, bathroom, bus, couch or office. Outside bed, on about ${pct(b.locationEvents.chance)} of nights something interrupts you (a knock on the door, the dog, your boss): react in time for 🧠 and a gift, miss it and you pay. Practice them from the main menu.` },
  { icon: '🎮', title: 'Playable ads', text: `Some ads are minigames. Playing gives a small reward; win to pick ${b.playables.winPicks} of ${b.playables.winOffers} free offers, lose and you pay a penalty. Practice them from the main menu.` },
  { icon: '⚠️', title: 'Weeks and bosses', text: "Saturday has a minor boss, Sunday a real one: tap tonight's effects to see what it does. Any other night can be skipped for a reward, but then there's no shop that morning." },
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
