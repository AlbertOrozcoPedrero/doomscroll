/**
 * How to Play: short rule cards (one per topic). Numbers come from balance.ts.
 */
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from './BottomSheet';
import { RichText } from './Chips';
import { IconText } from './Icons';
import { BASE } from '../game/balance';
import { VOUCHERS_PER_WEEK } from '../game/shop';
import { colors } from '../theme';

const b = BASE;
const pct = (v: number) => `${Math.round(v * 100)}%`;
export const HOW_TO_PLAY: { icon: string; title: string; text: string }[] = [
  { icon: '🎯', title: 'The goal', text: `Scroll every night until you fall asleep. Hit tonight's 🧠 target or the run ends. Survive ${b.run.weeks} weeks (${b.run.weeks * 7} nights) to win.` },
  { icon: '👀', title: 'What a post gives', text: `Every post gives 🧠 when it shows up [see] and when you like it [like]. You get ${b.start.likes} likes a night to start, so pick the good ones; likes you don't use pay clout.` },
  { icon: '😴', title: 'Sleep', text: 'Every post makes you a bit sleepier. When the bar is full you fall asleep and the night ends: reach the target before that.' },
  { icon: '🃏', title: 'Seen hands', text: `The categories of the posts you see in a row make a hand, like poker: Double (2 in a row), Triple (3), Two Doubles (2 + 2), Full (3 + 2) and Poker (4). A hand waits while it can still grow and scores when the chain breaks (an ad, a Black & White post, or a single post between two runs), or right away once it's finished: a Full on its 5th post, a Poker on its 4th. A #duet post counts as two posts in its run. A hand pays a fixed 🧠 (Double ${b.hands.kinds.double.points} … Poker ${b.hands.kinds.poker.points}) plus everything its posts gave (Seen and Like), multiplied by your likes: each liked post in the hand adds +${b.hands.likeMult} to the multiplier. Example: like 2 posts of a Triple: ×${1 + 2 * b.hands.likeMult}. The hand adds everything it shows. A post in no hand just gives its own Seen and Like. The photo strip on the post shows the hand as it builds and what it would pay right now.` },
  { icon: '✨', title: 'Points × Mult and rarity', text: `Every post is Points × Mult. Hyped posts (a gold frame) get +${b.editions.rarePoints} Points, Trending (holo frame) +${b.editions.trendingMult} Mult, Viral (rainbow frame) ×${b.editions.viralXMult} after everything else.` },
  { icon: '🫂', title: 'Friends', text: `Your friends sit in the bar above the feed (up to ${b.friends.slots}). Their effects add up from left to right: drag them to change the order, tap one to see what it does. You start with none: find them in the shop and in packs.` },
  { icon: '🎒', title: 'Items', text: 'One use each, from the items bar at night: less sleepiness, extra likes, a free pack, filters and seals for your feed… Events and playable ads can give you items or free packs too.' },
  { icon: '🛒', title: 'Clout and the shop', text: `Dopamine 🧠 is only your score: reach each night's target. Every night you pass pays 👑 clout: ${b.clout.perNight.normal} (${b.clout.perNight.minor} on Saturdays, ${b.clout.perNight.major} on Sundays), +${b.clout.perUnusedLike} for each like you didn't use, and +1 interest for every ${b.clout.interestPer} you hold (max ${b.clout.interestMax}). Spend it in the morning shop: ${b.shop.offers} offers (friends and items) and ${b.shop.packOffers} packs (open one, pick your cards; Boost packs level up a category's posts). Each week also brings ${VOUCHERS_PER_WEEK} vouchers (account upgrades). Refresh re-rolls the offers; packs and vouchers stay.` },
  { icon: '🛏️', title: 'Where you scroll', text: `Each run happens somewhere: bed, bathroom, bus, couch or office. Outside bed, on about ${pct(b.locationEvents.chance)} of nights something interrupts you (a knock on the door, the dog, your boss): react in time for 🧠 and a gift, miss it and you pay. Practice them from the main menu.` },
  { icon: '🎮', title: 'Playable ads', text: `Some ads are minigames. Playing gives a small reward; win to pick ${b.playables.winPicks} of ${b.playables.winOffers} free offers, lose and you pay a penalty. Practice them from the main menu.` },
  { icon: '⚠️', title: 'Weeks and bosses', text: "Saturday has a minor boss, Sunday a real one: tap tonight's effects to see what it does. Any other night can be skipped for a reward, but then there's no shop that morning." },
];

export function HowToPlay({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} onClose={onClose} testID="how-to-play">
      <View style={{ gap: 12, paddingBottom: 16 }}>
        <Text style={styles.title}>How to play</Text>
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
  card: { backgroundColor: colors.surface, borderRadius: 16, padding: 12, gap: 4 },
  cardTitle: { color: colors.text, fontWeight: '900', fontSize: 15 },
});
