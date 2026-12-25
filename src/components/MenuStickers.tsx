/**
 * The main menu's stickers: four at random of who's in your feed (Settings), others each time the menu opens, in a row. Drag one to reorder them: it cries
 * in your hand, the others fly out of its way, and let go, it flies to its place. Tap one: another of its stickers.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Feed, PLAYABLE } from '../game/characters';
import { Chibi } from './Character';
import { CHIBI, ChibiMood } from './characterArt.generated';

const COUNT = 4;
/** Who's on the menu: a few at random of the ones you can play as, girls, boys or (both) half and half. One whose chibis aren't made yet isn't drawn. */
export function drawStickers(feed: Feed): string[] {
  const some = (who: 'girl' | 'boy', n: number) => shuffle(PLAYABLE.filter((c) => c.who === who && ALL.every((m) => CHIBI[c.id]?.[m] !== undefined)).map((c) => c.id)).slice(0, n);
  if (feed === 'both') return shuffle([...some('girl', COUNT / 2), ...some('boy', COUNT / 2)]);
  return some(feed === 'boys' ? 'boy' : 'girl', COUNT);
}
const HELD: ChibiMood = 'bust';
/** what a tap can show: every mood but the one they start with and the crying one */
export const TAP_MOODS: ChibiMood[] = ['tease', 'win', 'excited', 'jackpot', 'thanks', 'flirty', 'goodnight'];
const ALL: ChibiMood[] = ['hello', HELD, ...TAP_MOODS];
/** a finger that moved less than this only tapped */
const TAP = 6;
/** the ones at the ends stand a bit higher */
const LIFT = 12;

/** `onHold`: one is in your hand or flying back (draw this over the buttons) */
export function MenuStickers({ feed, onHold }: { feed: Feed; onHold: (held: boolean) => void }) {
  return <Row key={feed} feed={feed} onHold={onHold} />;
}

function Row({ feed, onHold }: { feed: Feed; onHold: (held: boolean) => void }) {
  const { width: W } = useWindowDimensions();
  const height = Math.min(180, W * 0.4);
  const width = height * 0.72;
  // (they overlap a little)
  const step = width - 2 * Math.min(13, W * 0.03);
  const [ids] = useState(() => drawStickers(feed));
  const [order, setOrder] = useState(ids);
  // the last one picked up is drawn on top
  const [last, setLast] = useState<string | null>(null);
  const place = (slot: number) => ({ x: slot * step, y: slot === 0 || slot === ids.length - 1 ? 0 : LIFT });
  return (
    <View style={{ width: step * (ids.length - 1) + width, height: height + LIFT, marginTop: 18 }} testID="menu-stickers">
      {ids.map((id) => (
        <Sticker
          key={id}
          id={id}
          height={height}
          to={place(order.indexOf(id))}
          onTop={last === id}
          onHold={(held) => {
            if (held) setLast(id);
            onHold(held);
          }}
          // held over another's place: it takes it, and the ones between move over
          onOver={(x) => {
            const slot = Math.max(0, Math.min(ids.length - 1, Math.round(x / step)));
            setOrder((o) => {
              if (o[slot] === id) return o;
              const rest = o.filter((k) => k !== id);
              return [...rest.slice(0, slot), id, ...rest.slice(slot)];
            });
          }}
        />
      ))}
    </View>
  );
}

function Sticker({ id, height, to, onTop, onHold, onOver }: { id: string; height: number; to: { x: number; y: number }; onTop: boolean; onHold: (held: boolean) => void; onOver: (x: number) => void }) {
  const [mood, setMood] = useState<ChibiMood>('hello');
  const [held, setHeld] = useState(false);
  const at = useRef(new Animated.ValueXY(to)).current;
  const latest = useRef({ to, onHold, onOver });
  latest.current = { to, onHold, onOver };
  const holding = useRef(false);

  const fly = (done?: () => void) => Animated.spring(at, { toValue: latest.current.to, speed: 11, bounciness: 7, useNativeDriver: false }).start(({ finished }) => finished && done?.());
  // its place changed: it flies there (the one in your hand waits until you let go)
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else if (!holding.current) fly();
  }, [to.x, to.y]); // eslint-disable-line react-hooks/exhaustive-deps

  const pan = useRef((() => {
    let from = { x: 0, y: 0 };
    const drop = () => {
      holding.current = false;
      setHeld(false);
      fly(() => latest.current.onHold(false));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      // (caught in the air: from where it is)
      onPanResponderGrant: () => at.stopAnimation((v) => (from = v)),
      onPanResponderMove: (_, g) => {
        if (!holding.current && Math.hypot(g.dx, g.dy) < TAP) return;
        if (!holding.current) {
          holding.current = true;
          setHeld(true);
          latest.current.onHold(true);
        }
        at.setValue({ x: from.x + g.dx, y: from.y + g.dy });
        latest.current.onOver(from.x + g.dx);
      },
      onPanResponderRelease: () => {
        if (!holding.current) setMood((m) => pick(TAP_MOODS.filter((x) => x !== m)));
        drop();
      },
      onPanResponderTerminate: drop,
    });
  })()).current;

  const shown = held ? HELD : mood;
  return (
    <Animated.View {...pan.panHandlers} style={[styles.sticker, { zIndex: onTop ? 1 : 0, transform: at.getTranslateTransform() }]} testID={`menu-sticker-${id}`}>
      {/* (all of them are drawn from the start, so a change never flickers) */}
      {ALL.map((m) => (
        <Chibi key={m} id={id} mood={m} height={height} style={[m !== 'hello' && StyleSheet.absoluteFill, { opacity: m === shown ? 1 : 0 }]} />
      ))}
    </Animated.View>
  );
}

/** in a random order */
function shuffle<T>(xs: T[]): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

const styles = StyleSheet.create({
  sticker: {
    position: 'absolute', left: 0, top: 0,
    // (web: a finger on it drags it, not the page)
    ...(Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', cursor: 'grab' } as object) : {}),
  },
});
