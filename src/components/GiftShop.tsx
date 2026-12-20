/**
 * The shop's stage 2 (the last), Gift: a chat with one of the girls (by the day; each works for a category:
 * giftShop.ts). A chat window (her ring, name and "Active now" on top) with her standing faintly behind it. Her
 * "good morning" waits for you; you pick one of 3 answers, then the chat plays like real messaging (each of her
 * messages after "typing…"; yours show "Seen"):
 *
 *  - a selfie first (one of her own post pictures, a different one each morning)
 *  - her line, then the presents as an attachment: comic wrapped boxes, all alike (you don't know what's
 *    inside), each with its price tag (the first you open is free)
 *  - tap one: your pick appears as your message, she types… and answers with what it was (a friend's effect on
 *    her category's posts, for your next night). An opened box shows what was inside; tap it for the tooltip
 *  - when they're all open, she says goodbye
 *
 * Footer: back to Friends, or on to the night. After this there's no more shop.
 */
import { Pic } from './Pic';
import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FRIEND_MAP, friendHandle, friendText, giftDef } from '../game/friends';
import { giftCost, GiftGirl, giftGirl, giftSelfie, openGiftWhy } from '../game/giftShop';
import { GiftBox, SaveData, TypeId } from '../game/types';
import { RARITY, short } from '../theme';
import { RichText } from './Chips';
import { C, GRADIENT, GradientButton } from './FriendShop';
import { Anchor, measureOrNull, Popover, ViewRef } from './Popover';
import { GIRL_ART } from './postArt.generated';
import { Face, GIRL_CUT } from './GirlFace';
import { Clout, Icon, ICON_COLOR, TypeIcon } from './Icons';
import { playVoice } from '../audio/sound';

/** what she says: her hello (under the selfie, which changes every day: keep it general), her invitation, after you open one, "another?" and goodbye */
const LINES: Record<
  GiftGirl,
  {
    hi: string;
    /** your 3 answers to her hello (stacked on the right, like suggested replies) */
    answers: [string, string, string];
    pick: string;
    got: string;
    again: string;
    out: string;
  }
> = {
  freya: {
    hi: 'Morning, you 😉',
    answers: ['Morning 😊', 'Hey gorgeous 😏', 'Who’s this? 👀'],
    pick: 'I got you a little something. Pick one!',
    got: 'Told you I have good taste.',
    again: 'Want another? This one will cost you 😘',
    out: 'All gone. Come see me at the gym tomorrow 😘',
  },
  kaede: {
    hi: 'MORNING!! 💪',
    answers: ['Morning, captain!', 'Too early 😴', 'What’s up? 💪'],
    pick: 'Brought you something. Pick one, it’s on me!',
    got: 'Go win tonight!',
    again: 'Another one? Winner pays!',
    out: 'That’s all of them. Rematch tomorrow!',
  },
  rin: {
    hi: 'Good morning. 🍵',
    answers: ['Good morning.', 'Morning, Rin 🍵', 'Hi 👋'],
    pick: 'I wrapped these for you. Choose one.',
    got: 'A good choice. Use it tonight.',
    again: 'Another? It’s not free this time.',
    out: 'Nothing left. Rest well.',
  },
  nia: {
    hi: 'GOOD MORNING from somewhere!! 😆',
    answers: ['Where are you?? 😂', 'Morning, Nia ☀️', 'Are you lost again?'],
    pick: 'Found these on the trail. Pick one, trust me!',
    got: 'See? Trust me 😎',
    again: 'Another? Okay, but this one costs you!',
    out: 'All gone! Gotta run, literally 🏃',
  },
  hana: {
    hi: 'mm… morning 😴',
    answers: ['Morning, sleepyhead 😊', 'Did Mochi wake you? 🐱', 'Go back to bed 😏'],
    pick: 'The cats picked these for you. Well, they sat on them. Pick one 🐾',
    got: 'Sumi approves. I think 🐈‍⬛',
    again: 'Another? Mochi wants treats for this one 😼',
    out: 'All gone… nap time. Come cuddle tomorrow? 💤',
  },
  yara: {
    hi: 'Good morning!! Churro says hi too 🐹',
    answers: ['Hi Churro! And you 😊', 'Morning, Yara 🧀', 'How many pets now? 👀'],
    pick: 'Pepper and Ghost wrapped these (they chewed a bit). Pick one!',
    got: '*in Duchess’s voice* A worthy choice, peasant 👑',
    again: 'Another? Churro is demanding payment 😤',
    out: 'That’s all! Off to build a new castle 🏰',
  },
  pip: {
    hi: 'Morning!! 🐦 *whistles*',
    answers: ['*whistles back* 😄', 'Morning, Pip ☀️', 'Is Mango on your head? 🦜'],
    pick: 'Mango and Kiwi hid these in my hair for you. Pick one!',
    got: 'Kiwi chirped, so it’s a good one 💚',
    again: 'Another? Mango says it costs a seed… or some clout 😉',
    out: 'All gone! Gotta clean feathers out of my hair 🪶',
  },
  sol: {
    hi: 'Morning! Taco says hi… from the sofa 🐶',
    answers: ['Morning, Sol ☀️', 'Did Taco walk today? 😂', 'Teach me a trick 😏'],
    pick: 'Sit… stay… good! Now pick one 😉',
    got: 'Good choice! You’d pass my puppy class 🏅',
    again: 'Again? Okay, but you have to earn the treat 🦴',
    out: 'All gone! Time to carry Taco home 🥔',
  },
  marisol: {
    hi: 'Hola 😘 Greetings from the beach 🌊',
    answers: ['Wish I was there 😍', 'Hi Marisol ☀️', 'Send more pics 😏'],
    pick: 'I brought you something from the islands… pick one 😉',
    got: 'Good taste. I like that 💋',
    again: 'Another one? You’ll have to come find me on the beach 🏝️',
    out: 'All gone! Back to the water… don’t miss me too much 😘',
  },
  lena: {
    hi: 'Oh! Hi… I just got down from the mountain 🏔️',
    answers: ['How was the view?', 'Hi Lena 🙂', 'Got any chocolate left?'],
    pick: 'I carried these all the way down. Pick one?',
    got: 'I hope you like it… 😊',
    again: 'Another? I always pack too much anyway 🍫',
    out: 'That’s everything in my backpack! See you at sunrise ⛰️',
  },
  juno: {
    hi: 'Hey 📸 Found the best rooftop in town, wanna see?',
    answers: ['Show me 😎', 'Hi Juno ✌️', 'Where are you now?'],
    pick: 'Picked these up on my walk… choose one ✌️',
    got: 'Nice pick. You’ve got an eye 😏',
    again: 'Another? Okay, but you’re in my next photo 📷',
    out: 'That’s all of them! Off to catch the blue hour 🌆',
  },
  priya: {
    hi: 'Hi! Sorry, I was sketching a temple ✏️ Did you know it’s 900 years old?',
    answers: ['Tell me more 🤓', 'Hi Priya 🙂', 'Can I see your sketches?'],
    pick: 'I found these at the market… each one has a story. Pick one?',
    got: 'Good pick! That one’s my favourite story 📜',
    again: 'Another? Okay, but you have to listen to the history 😄',
    out: 'That’s all I brought! Off to get lost somewhere new 🗺️',
  },
  mei: {
    hi: '…oh. Hi. I’m in a dumpling queue, so make it quick 🥟',
    answers: ['Rate my vibe /10 😏', 'Hi Mei 🖤', 'Save me a dumpling?'],
    pick: 'Fine. I brought these from the night market. Pick one, I won’t judge. Much.',
    got: 'Hm. Good taste. That’s a solid 9/10 🖤',
    again: 'Another one? …okay, that’s actually cute. Don’t tell anyone.',
    out: 'That’s all of them. The noodle stall opens in five, bye 🍜',
  },
  bianca: {
    hi: 'Ciao, bello! 🎶 You caught me mid-aria and mid-ragù',
    answers: ['Sing for me 🎤', 'Ciao Bianca 🍝', 'What’s cooking?'],
    pick: 'Ecco! I made these with my own two hands. Choose one, and choose with your heart!',
    got: 'Bravissimo! 👏 That one is my favourite. Don’t tell the others',
    again: 'Another? Mamma mia, you’ll make me blush into the sauce 🍅',
    out: 'Finito! Everything’s gone. Now come back hungry tomorrow 😘',
  },
  lulu: {
    hi: 'Hiii! 🍓 Hold on, I have to take a picture of this cake first… okay! Hi!',
    answers: ['Share a bite? 🍰', 'Hi Lulu 🍒', 'Best dessert today?'],
    pick: 'I picked these up on my café crawl! Choose one, they’re all sweet. Like you 💗',
    got: 'Yay! That’s the one I was secretly hoping you’d pick 🍒',
    again: 'Another one? You have a sweet tooth too… I knew I liked you 🧁',
    out: 'All gone! I’m off to find tomorrow’s cake. Save me a seat? 🍰',
  },
  ama: {
    hi: 'Well, look who walked into my bar 🍸 What are we drinking tonight?',
    answers: ['Surprise me 😏', 'Hi Ama 🍹', 'Something pink?'],
    pick: 'I made these just for you. Go on, pick one. I’ll know if you choose wrong 😉',
    got: 'Good taste. I knew there was a reason I like you 🍒',
    again: 'Another round? Careful, I could get used to this 💋',
    out: 'Last call, the bar’s empty. Come back tomorrow, I’ll save you a seat 🌙',
  },
};

/** the wrapping papers, box by box */
const PAPERS = [
  { paper: '#ff3d7f', dot: '#ffffff', kind: 'polka', name: 'pink' },
  { paper: '#2ec4b6', dot: '#e9fffb', kind: 'stripes', name: 'striped' },
  { paper: '#a855f7', dot: '#ffd23f', kind: 'dots', name: 'purple' },
] as const;

const useNative = Platform.OS !== 'web';
/** the chat window's width */
const WIN_W = Math.min(Dimensions.get('window').width, 480) - 20;
const INK = '#111';

/** A wrapped present, comic style: patterned paper, a gold ribbon, a bow, black ink */
function Present({ i, w = 62, h = 66 }: { i: number; w?: number; h?: number }) {
  const p = PAPERS[i % PAPERS.length];
  const lid = Math.round(h * 0.26);
  const W = w + 8;
  const H = h + 20;
  const top = 20;
  const id = `gift-clip-${i}`;
  const pattern = (x: number, y: number, bw: number, bh: number) => {
    const out = [];
    if (p.kind === 'stripes') {
      for (let s = -bh; s < bw; s += 14)
        out.push(<Path key={s} d={`M${x + s} ${y + bh} L${x + s + bh} ${y} L${x + s + bh + 7} ${y} L${x + s + 7} ${y + bh} Z`} fill={p.dot} />);
    } else {
      const step = p.kind === 'polka' ? 13 : 11;
      let row = 0;
      for (let yy = y + 5; yy < y + bh; yy += step, row++)
        for (let xx = x + 5 + (row % 2 ? step / 2 : 0); xx < x + bw; xx += step)
          out.push(<Circle key={`${xx}-${yy}`} cx={xx} cy={yy} r={p.kind === 'polka' ? 2.8 : 2} fill={p.dot} />);
    }
    return out;
  };
  const bx = 4;
  const by = top + lid - 2;
  const bh = h - lid + 2;
  const c = W / 2;
  return (
    <Svg width={W} height={H}>
      <Defs>
        <ClipPath id={`${id}b`}>
          <Rect x={bx} y={by} width={w} height={bh} rx={5} />
        </ClipPath>
        <ClipPath id={`${id}l`}>
          <Rect x={0} y={top} width={W} height={lid} rx={5} />
        </ClipPath>
      </Defs>
      {/* the box */}
      <Rect x={bx} y={by} width={w} height={bh} rx={5} fill={p.paper} />
      <G clipPath={`url(#${id}b)`}>{pattern(bx, by, w, bh)}</G>
      <Rect x={c - 7} y={by} width={14} height={bh} fill="#ffd23f" stroke={INK} strokeWidth={2.5} />
      <Rect x={bx} y={by} width={w} height={bh} rx={5} fill="none" stroke={INK} strokeWidth={3} />
      {/* the lid */}
      <Rect x={0} y={top} width={W} height={lid} rx={5} fill={p.paper} />
      <G clipPath={`url(#${id}l)`}>{pattern(0, top, W, lid)}</G>
      <Rect x={c - 7} y={top} width={14} height={lid} fill="#ffd23f" stroke={INK} strokeWidth={2.5} />
      <Rect x={0} y={top} width={W} height={lid} rx={5} fill="none" stroke={INK} strokeWidth={3} />
      {/* the bow */}
      <Path
        d={`M${c} ${top + 2} C${c - 16} ${top - 18} ${c - 26} ${top - 12} ${c - 22} ${top - 2} C${c - 18} ${top + 6} ${c - 6} ${top + 4} ${c} ${top + 2} Z M${c} ${top + 2} C${c + 16} ${top - 18} ${c + 26} ${top - 12} ${c + 22} ${top - 2} C${c + 18} ${top + 6} ${c + 6} ${top + 4} ${c} ${top + 2} Z`}
        fill="#ffd23f"
        stroke={INK}
        strokeWidth={2.5}
      />
      <Circle cx={c} cy={top + 1} r={5} fill="#ffd23f" stroke={INK} strokeWidth={2.5} />
    </Svg>
  );
}

/** A message arriving: it slides up and fades in (from your side for yours) */
function Pop({ children, style, from = 'her' }: { children: React.ReactNode; style?: object; from?: 'her' | 'me' }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(a, {
      toValue: 1,
      friction: 7,
      tension: 110,
      useNativeDriver: useNative,
    }).start();
  }, [a]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: a,
          transform: [
            {
              translateY: a.interpolate({
                inputRange: [0, 1],
                outputRange: [16, 0],
              }),
            },
            {
              translateX: a.interpolate({
                inputRange: [0, 1],
                outputRange: [from === 'me' ? 18 : -10, 0],
              }),
            },
            {
              scale: a.interpolate({
                inputRange: [0, 1],
                outputRange: [0.92, 1],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Her bubble (white, black ink, a comic shadow) */
function Hers({ children, testID }: { children: React.ReactNode; testID?: string }) {
  return (
    <Pop style={styles.hersWrap}>
      <View style={styles.hers} testID={testID}>
        {children}
      </View>
    </Pop>
  );
}

/** Her selfie: double-tap it to like it, once (a big heart pops, then a heart badge stays on its corner) */
function Selfie({ source, liked, onLike }: { source: number; liked: boolean; onLike: () => void }) {
  const last = useRef(0);
  const pop = useRef(new Animated.Value(0)).current;
  const badge = useRef(new Animated.Value(liked ? 1 : 0)).current;
  const tap = () => {
    if (liked) return; // liked once: that's it
    const now = Date.now();
    if (now - last.current > 320) {
      last.current = now;
      return;
    }
    last.current = 0;
    pop.setValue(0);
    Animated.sequence([
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: useNative }),
      Animated.timing(pop, { toValue: 2, duration: 260, delay: 280, useNativeDriver: useNative }),
    ]).start();
    Animated.spring(badge, { toValue: 1, delay: 250, friction: 4, tension: 140, useNativeDriver: useNative }).start();
    onLike();
  };
  return (
    <Pressable onPress={tap} disabled={liked} testID="gift-selfie" accessibilityLabel={liked ? 'Her picture, liked' : 'Her picture (double-tap to like)'}>
      <View style={styles.selfie}>
        <Pic source={source} style={styles.selfieImg} />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.bigHeart,
            {
              opacity: pop.interpolate({ inputRange: [0, 0.2, 1, 2], outputRange: [0, 1, 1, 0] }),
              transform: [{ scale: pop.interpolate({ inputRange: [0, 1, 2], outputRange: [0.3, 1, 1.25] }) }],
            },
          ]}
        >
          <Icon name="heart" size={84} fill={ICON_COLOR.heart} outline="#fff" strokeWidth={1.2} />
        </Animated.View>
      </View>
      {/* the like: a heart on the picture's corner, like a reaction */}
      <Animated.View style={[styles.likeBadge, { opacity: badge, transform: [{ scale: badge }] }]} testID={liked ? 'gift-liked' : undefined}>
        <Icon name="heart" size={17} fill={ICON_COLOR.heart} shadow={false} strokeWidth={1.2} />
      </Animated.View>
    </Pressable>
  );
}

/** The chat's wallpaper, like a messaging app's: a soft pink-to-purple glow, and faint doodles (hearts, sparkles,
 * her category's icon) scattered in a loose grid, each turned a little */
const DOODLES = ['heart', 'sparkle', 'type', 'flame', 'heart', 'bolt', 'type', 'sparkle'] as const;
function Wallpaper({ width, height, type, children }: { width: number; height: number; type: TypeId; children?: React.ReactNode }) {
  const cell = 62;
  const cols = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(height / cell) + 1;
  const items: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const n = r * 7 + c * 3;
      const d = DOODLES[n % DOODLES.length];
      const x = c * cell + (r % 2 ? cell / 2 : 0) - 14 + ((n * 13) % 11);
      const y = r * cell - 10 + ((n * 17) % 13);
      const rot = `${((n * 37) % 50) - 25}deg`;
      items.push(
        <View key={`${r}-${c}`} style={{ position: 'absolute', left: x, top: y, transform: [{ rotate: rot }] }}>
          {d === 'type' ? (
            <TypeIcon type={type} size={22} color={WALL_INK} strokeWidth={2} />
          ) : (
            <Icon name={d} size={22} color={WALL_INK} shadow={false} strokeWidth={2} />
          )}
        </View>,
      );
    }
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <View style={[StyleSheet.absoluteFill, { opacity: 0.09 }]}>{items}</View>
      {children}
      <LinearGradient
        colors={['rgba(255,61,127,0.16)', 'rgba(168,85,247,0.10)', 'rgba(23,19,42,0)']}
        locations={[0, 0.45, 1]}
        start={{ x: 0.5, y: 1 }}
        end={{ x: 0.5, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
const WALL_INK = '#ffb3d9';
/** the chat window's colour (her silhouette is filled with it, to hide the doodles behind her) */
const WINDOW_BG = '#17132a';

/** Your message (her app's gradient) */
function Mine({ text }: { text: string }) {
  return (
    <Pop style={styles.mineWrap} from="me">
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.mine}>
        <Text style={styles.mineText}>{text}</Text>
      </LinearGradient>
    </Pop>
  );
}

/** She's typing: three dots bouncing one after the other */
function Typing() {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(t, {
        toValue: 3,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: useNative,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);
  return (
    <Pop style={styles.hersWrap}>
      <View style={[styles.hers, styles.typing]} testID="gift-typing">
        {[0, 1, 2].map((i) => (
          <Animated.View
            key={i}
            style={[
              styles.dot,
              {
                transform: [
                  {
                    translateY: t.interpolate({
                      inputRange: [i, i + 0.5, i + 1, 3],
                      outputRange: [0, -5, 0, 0],
                      extrapolate: 'clamp',
                    }),
                  },
                ],
              },
            ]}
          />
        ))}
      </View>
    </Pop>
  );
}

/** How long she types a message (a longer one takes longer) */
const typeMs = (text: string) => Math.min(1300, 450 + text.length * 14);

/** An opened present: what was inside (its rarity as the border); tap: what it does */
function OpenedBox({ box, onTip }: { box: GiftBox; onTip: (a: Anchor) => void }) {
  const ref = useRef<ViewRef>(null);
  const f = FRIEND_MAP[box.friend];
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, {
      toValue: 1,
      friction: 4,
      tension: 90,
      useNativeDriver: useNative,
    }).start();
  }, [pop]);
  return (
    <Pressable
      ref={ref}
      style={styles.boxCell}
      onPress={() => measureOrNull(ref, (a) => onTip(a ?? { x: 120, y: 400, w: 70, h: 86 }))}
      testID={`gift-open-${box.id}`}
      accessibilityLabel={`${friendHandle(f)}, tonight only`}
    >
      <View style={styles.openedSpace}>
        <Animated.View
          style={[
            styles.face,
            {
              borderColor: RARITY[f.rarity].color,
              transform: [
                {
                  scale: pop.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.2, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Text style={{ fontSize: 30 }}>{f.emoji}</Text>
        </Animated.View>
      </View>
      {/* (no tag: it's plainly open) an empty spot the height of a price tag keeps the row even */}
      <View style={[styles.price, styles.openedTag]} />
    </Pressable>
  );
}

interface Props {
  save: SaveData;
  onOpen: (boxId: string) => void;
  /** your answer to her "good morning" (0-2) */
  onReply: (reply: number) => void;
  /** you double-tapped her selfie */
  onLike: () => void;
  onNight: () => void;
}

export function GiftShop({ save, onOpen, onReply, onLike, onNight }: Props) {
  const insets = useSafeAreaInsets();
  const gift = save.shop?.gift ?? { boxes: [], opened: 0 };
  const girl = giftGirl(save);
  const who = girl.id;
  const cut = GIRL_CUT[who];
  const lines = LINES[who];
  const pics = GIRL_ART[who] ?? [];
  const selfie = pics[giftSelfie(save, pics.length)];
  const cost = giftCost(save);
  // the order you opened them in (ones opened before this visit first)
  const [order, setOrder] = useState<string[]>(() => gift.boxes.filter((x) => x.opened).map((x) => x.id));
  const [tip, setTip] = useState<{ id: string; anchor: Anchor } | null>(null);
  const tipBox = tip ? gift.boxes.find((x) => x.id === tip.id) : null;
  const tipFriend = tipBox ? giftDef(tipBox.friend, tipBox.type) : null;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // her figure fills the chat's whole body (messages and what's under them), behind your answers and the Night button:
  // it keeps that size whatever shows under the messages
  const [area, setArea] = useState({ width: 360, height: 480 });
  const girlBox = { height: area.height, width: area.height * cut.aspect, left: (area.width - area.height * cut.aspect) / 2 };

  // the whole chat, in order: who sends it, and what (`text` sets how long she types it)
  type Msg = {
    key: string;
    from: 'her' | 'me';
    text: string;
    render: () => React.ReactNode;
  };
  const msgs: Msg[] = [];
  // her "good morning" is waiting when you come in
  msgs.push({
    key: 'hi',
    from: 'her',
    text: lines.hi,
    render: () => (
      <Hers>
        <Text style={styles.hersText}>{lines.hi}</Text>
      </Hers>
    ),
  });
  const replied = gift.reply !== undefined;
  if (replied) {
    const answer = lines.answers[gift.reply!] ?? lines.answers[0];
    msgs.push({
      key: 'answer',
      from: 'me',
      text: answer,
      render: () => <Mine text={answer} />,
    });
    if (selfie !== undefined)
      msgs.push({
        key: 'selfie',
        from: 'her',
        text: 'a picture…',
        render: () => (
          <Pop style={styles.selfieWrap}>
            <Selfie source={selfie} liked={!!gift.liked} onLike={likeSelfie} />
          </Pop>
        ),
      });
    msgs.push({
      key: 'pick',
      from: 'her',
      text: lines.pick,
      render: () => (
        <Hers testID="gift-says">
          <Text style={styles.hersText}>{lines.pick}</Text>
        </Hers>
      ),
    });
    msgs.push({
      key: 'gifts',
      from: 'her',
      text: 'gifts',
      render: () => (
        <Pop style={styles.attachWrap}>
          <View style={styles.attach}>
            {/* what you can spend on them */}
            <View style={styles.wallet}>
              <Clout size={14} />
              <Text style={styles.walletText} testID="balance">
                {short(save.clout)}
              </Text>
            </View>
            <View style={styles.boxesRow} testID="gift-boxes">
              {gift.boxes.map((box, i) => {
                if (box.opened && FRIEND_MAP[box.friend])
                  return <OpenedBox key={box.id} box={box} onTip={(anchor) => setTip((t) => (t?.id === box.id ? null : { id: box.id, anchor }))} />;
                const why = openGiftWhy(save, box.id);
                const paper = PAPERS[i % PAPERS.length].name;
                return (
                  <Pressable
                    key={box.id}
                    onPress={() => !why && open(box)}
                    style={[styles.boxCell, !!why && { opacity: 0.5 }]}
                    testID={`gift-${box.id}`}
                    accessibilityLabel={cost ? `Open the ${paper} gift for ${cost} clout` : `Open the ${paper} gift, free`}
                  >
                    <Present i={i} />
                    <View style={styles.price}>
                      {cost === 0 ? (
                        <Text style={styles.priceText}>FREE</Text>
                      ) : (
                        <>
                          <Clout size={11} />
                          <Text style={styles.priceText}>{cost}</Text>
                        </>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Pop>
      ),
    });
  }
  order.forEach((id, n) => {
    const i = gift.boxes.findIndex((x) => x.id === id);
    const box = gift.boxes[i];
    const g = box && giftDef(box.friend, box.type);
    if (!g) return;
    // (no message from you: the box opens where it is, and she answers)
    msgs.push({
      key: `re-${id}`,
      from: 'her',
      text: friendText(g) + lines.got,
      render: () => (
        <Hers testID={n === order.length - 1 ? 'gift-reply' : undefined}>
          <RichText text={friendText(g)} color={INK} size={14} iconTypes />
          <Text style={styles.hersText}>{lines.got}</Text>
        </Hers>
      ),
    });
    // after each: another? (or goodbye, when that was the last)
    const done = n === gift.boxes.length - 1;
    const follow = done ? lines.out : lines.again;
    msgs.push({
      key: `follow-${id}`,
      from: 'her',
      text: follow,
      render: () => (
        <Hers>
          <Text style={[styles.hersText, styles.dim]}>{follow}</Text>
        </Hers>
      ),
    });
  });

  // her "good morning" is already there when you come in; your answer starts the rest, played in one by one (hers
  // after "typing…"). Coming back after answering shows what was said at once.
  const [shown, setShown] = useState(() => (replied ? msgs.length : 1));
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (shown >= msgs.length) return;
    const next = msgs[shown];
    if (next.from === 'me') {
      const t = setTimeout(() => setShown((n) => n + 1), 120);
      return () => clearTimeout(t);
    }
    const t1 = setTimeout(() => setTyping(true), 280);
    const t2 = setTimeout(
      () => {
        setTyping(false);
        setShown((n) => n + 1);
      },
      280 + typeMs(next.text),
    );
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [shown, msgs.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // her voice: her greeting when you come in to a new chat, then her thanks for each gift and her goodbye as they appear
  useEffect(() => {
    if (!replied) playVoice(who, 'greeting', { always: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const voiced = useRef(shown);
  useEffect(() => {
    if (shown <= voiced.current) return;
    voiced.current = shown;
    const m = msgs[shown - 1];
    if (m?.key.startsWith('re-')) playVoice(who, 'gift', { always: true });
    else if (m?.key.startsWith('follow-') && m.text === lines.out) playVoice(who, 'night', { always: true });
  }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const likeSelfie = () => {
    playVoice(who, 'flirty', { always: true });
    onLike();
  };

  // your last message: "Seen" under it once she's answering
  const lastMine = msgs.map((m) => m.from).lastIndexOf('me');

  const open = (box: GiftBox) => {
    setTip(null);
    setOrder((o) => [...o, box.id]);
    onOpen(box.id);
  };

  return (
    <LinearGradient colors={[C.bgTop, C.bg, C.bg]} locations={[0, 0.45, 1]} style={{ flex: 1 }} testID="gift-shop">
      {/* only forward from here: on to the night, once you've opened your free gift */}
      <View style={{ flex: 1 }}>
        <View style={[styles.window, { top: insets.top + 8, bottom: insets.bottom + 8 }]} testID="gift-chat">
          {/* the chat's header: her */}
          <View style={styles.header}>
            <LinearGradient colors={['#ffb36b', '#ff3d7f', '#a855f7']} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={styles.ring}>
              <View style={styles.ringIn}>
                <Face who={who} size={31} />
              </View>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={styles.handle} numberOfLines={1} testID="gift-handle">
                {girl.handle}
              </Text>
              <View style={styles.activeRow}>
                <View style={styles.online} />
                <Text style={styles.active}>Active now · </Text>
                <RichText text={`[type:${girl.category}]`} size={10} />
              </View>
            </View>
          </View>

          {/* the chat's body: the messages, then your answers or the Night button; her figure stands faintly behind,
              one size all along (girlBox) */}
          <View style={{ flex: 1 }} onLayout={(ev) => setArea(ev.nativeEvent.layout)}>
            <Wallpaper width={area.width} height={area.height} type={girl.category}>
              {/* she stands behind the chat, whole, in front of the doodles (her silhouette hides them), faint enough
                  not to get in the way of the messages */}
              <Image source={cut.img} tintColor={WINDOW_BG} style={[styles.girlMask, girlBox]} />
              <Image source={cut.img} style={[styles.girl, girlBox]} accessibilityLabel={girl.name} testID={`gift-girl-${who}`} />
            </Wallpaper>

            <View style={{ flex: 1 }}>
            <ScrollView
              ref={scroll}
              style={{ flex: 1 }}
              contentContainerStyle={styles.chatIn}
              onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
              showsVerticalScrollIndicator={false}
            >
              {msgs.slice(0, shown).map((m, i) => (
                <View key={m.key}>
                  {m.render()}
                  {i === lastMine && (shown > i + 1 || typing) && <Text style={styles.seen}>Seen</Text>}
                </View>
              ))}
              {typing && <Typing />}
            </ScrollView>
            </View>

          {/* the bottom of the chat, where your thumb is: your answers (3 ways; they all lead to the same chat, for
              now), then, once you've opened your free gift, on to the night (only forward from here) */}
          {!replied && shown >= 1 && (
            <View style={[styles.composer, styles.answers]} testID="gift-answers">
              {lines.answers.map((a, k) => (
                <Pressable
                  key={k}
                  onPress={() => onReply(k)}
                  style={({ pressed }) => [styles.answer, pressed && { opacity: 0.7 }]}
                  testID={`gift-answer-${k}`}
                  accessibilityLabel={`Answer: ${a}`}
                >
                  <Text style={styles.answerText}>{a}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {gift.opened > 0 && (
            <Pop style={styles.composer}>
              <GradientButton onPress={onNight} style={styles.night} testID="gift-night" label={`Night ${save.day}`}>
                <Text style={styles.nightText}>Night {save.day} ›</Text>
              </GradientButton>
            </Pop>
          )}
          </View>
        </View>
      </View>

      <Popover anchor={tipFriend ? tip!.anchor : null} onClose={() => setTip(null)} prefer="below" testID="gift-tip">
        {tipFriend && (
          <View style={styles.tip}>
            <Text style={styles.tipTitle}>{friendHandle(tipFriend)} · tonight only</Text>
            <RichText text={friendText(tipFriend)} color="#fff" size={14} iconTypes />
            <Text style={[styles.tipRarity, { color: RARITY[tipFriend.rarity].color }]}>{RARITY[tipFriend.rarity].label}</Text>
          </View>
        )}
      </Popover>
    </LinearGradient>
  );
}

const shadow = Platform.select<object>({
  web: { boxShadow: '3px 4px 0 #000' },
  default: {
    shadowColor: '#000',
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 4,
  },
});

const styles = StyleSheet.create({
  // the chat window: a phone's messages screen, comic ink
  window: {
    position: 'absolute',
    left: 6,
    right: 6,
    backgroundColor: WINDOW_BG,
    borderWidth: 3,
    borderColor: INK,
    borderRadius: 22,
    overflow: 'hidden',
    ...shadow,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#211b38',
    borderBottomWidth: 2,
    borderBottomColor: INK,
  },
  ring: { width: 40, height: 40, borderRadius: 20, padding: 2 },
  ringIn: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 2.5,
    borderColor: C.bgTop,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: { color: '#fff', fontWeight: '800', fontSize: 14 },
  online: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#3ddc84',
    marginRight: 4,
  },
  activeRow: { flexDirection: 'row', alignItems: 'center' },
  active: { color: C.dim, fontWeight: '600', fontSize: 11 },

  girl: { position: 'absolute', bottom: 0, opacity: 0.22 },
  girlMask: { position: 'absolute', bottom: 0 },
  chatIn: { gap: 8, padding: 10, paddingBottom: 14 },
  seen: {
    alignSelf: 'flex-end',
    color: C.dim,
    fontWeight: '600',
    fontSize: 11,
    marginTop: 3,
  },

  selfieWrap: { alignSelf: 'flex-start', marginBottom: 6 },
  bigHeart: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  likeBadge: {
    position: 'absolute',
    right: -8,
    bottom: -10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#211b38',
    borderWidth: 2.5,
    borderColor: INK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selfie: {
    width: 210,
    height: 250,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: INK,
    overflow: 'hidden',
    ...shadow,
  },
  // her pictures are 2:3; show their upper part (her face)
  selfieImg: { width: 204, height: 306, marginTop: -20 },
  hersWrap: { alignSelf: 'flex-start', maxWidth: WIN_W * 0.78 },
  hers: {
    backgroundColor: '#fff',
    borderWidth: 3,
    borderColor: INK,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
    ...shadow,
  },
  hersText: { color: INK, fontWeight: '800', fontSize: 15, lineHeight: 20 },
  dim: { color: '#6b6385' },
  typing: {
    flexDirection: 'row',
    gap: 5,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#6b6385' },
  mineWrap: { alignSelf: 'flex-end' },
  mine: {
    borderWidth: 3,
    borderColor: INK,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    ...shadow,
  },
  mineText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  // the bottom of the window: your answers, then the Night button
  composer: { paddingHorizontal: 10, paddingTop: 10, paddingBottom: 12, borderTopWidth: 2, borderColor: INK, backgroundColor: '#211b38' },
  // your answers: chips at the bottom of the window
  // (see-through: her figure shows behind your answers)
  answers: { alignItems: 'flex-end', gap: 8, backgroundColor: 'rgba(33,27,56,0.55)' },
  answer: {
    borderWidth: 2.5,
    borderColor: '#ff5fa2',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#2c2645',
  },
  answerText: { color: '#fff', fontWeight: '800', fontSize: 14 },

  attachWrap: { alignSelf: 'flex-start' },
  attach: {
    gap: 6,
    backgroundColor: C.card,
    borderWidth: 3,
    borderColor: INK,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 10,
    ...shadow,
  },
  boxesRow: { flexDirection: 'row', gap: 10 },
  wallet: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 4, marginTop: 2 },
  walletText: { color: '#ffd23f', fontWeight: '800', fontSize: 13, fontVariant: ['tabular-nums'] },
  night: { height: 52, borderRadius: 16, overflow: 'hidden' },
  nightText: { color: '#fff', fontWeight: '900', fontSize: 18 },
  boxCell: { alignItems: 'center', gap: 4 },
  openedSpace: {
    width: 70,
    height: 86,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  price: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#fff',
    borderWidth: 2.5,
    borderColor: INK,
    borderRadius: 6,
    paddingHorizontal: 6,
  },
  openedTag: { opacity: 0, height: 20 },
  priceText: { color: INK, fontWeight: '900', fontSize: 11 },
  face: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },

  tip: { gap: 4, paddingVertical: 2 },
  tipTitle: { color: '#fff', fontWeight: '700', fontSize: 15 },
  tipRarity: { fontWeight: '700', fontSize: 12 },
});
