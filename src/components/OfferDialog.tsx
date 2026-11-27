/**
 * Tapping a shop offer: it opens like a card from a pack, alone in the middle and floating, with a Buy
 * button under it (nothing to select). Buying plays the same "used" animation as pack cards: friends fly
 * up and vanish, items go a little up and down into the bag (bottom right), upgrades crumble. The purchase
 * goes through when the animation ends.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { describeChoice, PackDef, packTier, PACK_MAP } from '../game/shop';
import { PackOffer, SaveData, ShopOffer } from '../game/types';
import { colors } from '../theme';
import { RichText } from './Chips';
import { IconText } from './Icons';
import { bagSpotFallback, bagTarget } from './ItemFly';
import { CardFace, choiceEffect, floatCardW, stopAndRead, UsedCard } from './PackFloating';
import { PackArt } from './PackArt';

const ND = Platform.OS !== 'web';
/** the card in the dialog: as big as a pack card in the middle when it's being used */
const SHOWN_SCALE = 1.4;
/** how far the card floats up / down */
const BOB = 3;
const KIND_TITLE: Record<string, string> = { friends: 'Friend suggestion', items: 'Item', phone: 'Account upgrade', feed: 'Trend', category: 'Post upgrade' };

type Rect = { x: number; y: number; w: number; h: number };

/** `onBuy` missing: details only (the shop buys by drag and drop: a hint says how) */
export function OfferDialog({ offer, save, cost, onBuy, onClose }: { offer: ShopOffer | null; save: SaveData; cost: number | null; onBuy?: () => void; onClose: () => void }) {
  if (!offer) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <OfferBody key={offer.id} offer={offer} save={save} cost={cost} onBuy={onBuy} onClose={onClose} />
    </Modal>
  );
}

function OfferBody({ offer, save, cost, onBuy, onClose }: { offer: ShopOffer; save: SaveData; cost: number | null; onBuy?: () => void; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const c = describeChoice(offer.kind, offer.key, save);
  const can = !offer.sold && cost !== null && save.clout >= cost;
  const owned = offer.kind === 'friends' && save.friends.includes(offer.key);
  const w = floatCardW(width, 1);
  const h = w * 1.42;
  const mid = { x: width / 2, y: height * 0.42 };
  // `bobY`: where the float had the card when you pressed Buy, so the use animation starts right there
  const [using, setUsing] = useState<{ to: Rect | null; real: boolean; bobY: number } | null>(null);

  // it floats in place, like pack cards
  const bob = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 220, easing: Easing.out(Easing.back(1.5)), useNativeDriver: ND }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
        Animated.timing(bob, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, enter]);

  const buy = async () => {
    if (!can || using) return;
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    // stop the float and read where it is (stopAnimation reports the live value, native driver included)
    const bobY = -BOB + 2 * BOB * (await stopAndRead(bob));
    if (offer.kind !== 'items') return setUsing({ to: null, real: false, bobY });
    const bag = await bagTarget();
    setUsing({ to: bag.rect ?? bagSpotFallback(width, height, insets.bottom), real: bag.real, bobY });
  };

  // Trends are used right away (they crumble), so their button says Use
  const verb = offer.kind === 'friends' ? 'Add' : 'Buy';
  const label = offer.sold
    ? owned ? 'Added' : 'Sold'
    : cost === null
      ? offer.kind === 'friends' ? (owned ? 'Already your friend' : 'Friends full') : 'Full'
      : `${verb} · 👑 ${cost}`;
  const effect = <RichText text={choiceEffect(save, c)} size={10} color={colors.textDim} center iconTypes />;
  const ty = bob.interpolate({ inputRange: [0, 1], outputRange: [-BOB, BOB] });
  const scale = enter.interpolate({ inputRange: [0, 1], outputRange: [0.7, SHOWN_SCALE] });

  return (
    <Pressable style={styles.bg} onPress={using ? undefined : onClose} testID="offer-sheet">
      <Text style={[styles.title, { top: mid.y - (h * SHOWN_SCALE) / 2 - 56 }]}>{KIND_TITLE[offer.kind] ?? 'Offer'}</Text>
      {!using && (
        <Animated.View style={{ position: 'absolute', left: mid.x - w / 2, top: mid.y - h / 2, width: w, height: h, opacity: enter, transform: [{ translateY: ty }, { scale }] }} testID={`offer-card-${offer.id}`}>
          {/* (tapping the card doesn't close the dialog) */}
          <Pressable style={[{ flex: 1 }, styles.glow]} onPress={() => {}}>
            <CardFace c={c} effect={effect} w={w} />
          </Pressable>
        </Animated.View>
      )}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
        {onBuy ? (
          <Pressable disabled={!can || !!using} onPress={() => void buy()} style={[styles.buy, (!can || !!using) && { opacity: 0.4 }]} testID={`buy-${offer.id}`} accessibilityLabel={label}>
            <IconText style={styles.buyText}>{label}</IconText>
          </Pressable>
        ) : (
          <DragHint text={offer.sold ? label : `Hold it, then drag it onto your bar to buy${cost !== null ? ` · 👑 ${cost}` : ''}`} />
        )}
        <Pressable onPress={onClose} disabled={!!using} style={styles.close} testID="offer-close">
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      </View>
      {using && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <UsedCard
            c={c}
            effect={effect}
            from={{ x: mid.x, y: mid.y + using.bobY }}
            mid={mid}
            to={using.to}
            real={using.real}
            w={w}
            h={h}
            index={0}
            startScale={SHOWN_SCALE}
            onDone={() => {
              setUsing(null);
              onBuy?.();
            }}
          />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hint: { borderRadius: 16, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center', borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.35)' },
  hintText: { color: colors.text, fontWeight: '800', fontSize: 14, textAlign: 'center' },
  bg: { flex: 1, backgroundColor: 'rgba(5,5,12,0.94)' },
  title: { position: 'absolute', left: 0, right: 0, color: colors.text, fontWeight: '900', fontSize: 22, textAlign: 'center' },
  glow: { borderRadius: 16, shadowColor: '#ffcc33', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24, gap: 10 },
  buy: { backgroundColor: colors.accent, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  buyText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  close: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 16, paddingVertical: 13, alignItems: 'center', backgroundColor: '#1d1c29' },
  closeText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  packCol: { alignItems: 'center', gap: 18 },
  packTitle: { color: colors.text, fontWeight: '900', fontSize: 22, textAlign: 'center' },
  packWhat: { color: colors.text, fontWeight: '800', fontSize: 16, textAlign: 'center', marginTop: 10 },
  packTier: { color: colors.textDim, fontWeight: '700', fontSize: 13, textAlign: 'center', marginTop: -10 },
});

const PACK_WHAT: Record<string, string> = { friends: 'friend suggestions', phone: 'account upgrades', category: 'category upgrades', items: 'items' };

/**
 * Tapping a pack: the same kind of confirm screen as an offer, with the pack itself floating in the
 * middle (its price tag and "N out of M"), what's inside, and Buy. Buying opens it (the pack animation).
 */
export function PackDialog({ pack, save, cost, onBuy, onClose }: { pack: PackOffer | null; save: SaveData; cost: number; onBuy?: () => void; onClose: () => void }) {
  if (!pack) return null;
  const def = PACK_MAP[pack.packId];
  if (!def) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <PackBody key={pack.id} def={def} pack={pack} can={!pack.sold && save.clout >= cost} cost={cost} onBuy={onBuy} onClose={onClose} />
    </Modal>
  );
}

function PackBody({ def, pack, can, cost, onBuy, onClose }: { def: PackDef; pack: PackOffer; can: boolean; cost: number; onBuy?: () => void; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bob = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 220, easing: Easing.out(Easing.back(1.5)), useNativeDriver: ND }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
        Animated.timing(bob, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, enter]);
  const tier = packTier(def);
  const packW = Math.min(width * 0.4, 160);
  const ty = bob.interpolate({ inputRange: [0, 1], outputRange: [-BOB, BOB] });
  const scale = enter.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] });
  return (
    <Pressable style={styles.bg} onPress={onClose} testID="pack-sheet">
      <View style={[styles.packCol, { paddingTop: height * 0.14 }]} pointerEvents="box-none">
        <Text style={styles.packTitle}>{def.name}</Text>
        <Animated.View style={{ opacity: enter, transform: [{ translateY: ty }, { scale }] }}>
          {/* the pack itself, price tag and all (tapping it doesn't buy: Buy does) */}
          <PackArt def={def} price={cost} width={packW} state={pack.sold ? 'sold' : can ? 'buy' : 'poor'} onPress={() => {}} />
        </Animated.View>
        <Text style={styles.packWhat}>
          Pick {def.picks} of {def.size} {PACK_WHAT[def.kind] ?? 'cards'}
        </Text>
        {tier !== 'basic' && <Text style={styles.packTier}>{tier === 'viral' ? 'Viral: you keep more' : 'Trending: more cards to pick from'}</Text>}
      </View>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
        {onBuy ? (
          <Pressable disabled={!can} onPress={onBuy} style={[styles.buy, !can && { opacity: 0.4 }]} testID={`buy-pack-${pack.id}`}>
            <IconText style={styles.buyText}>{pack.sold ? 'Opened' : `Open · 👑 ${cost}`}</IconText>
          </Pressable>
        ) : (
          <DragHint text={pack.sold ? 'Opened' : `Hold it, then drag it onto your bar to open it · 👑 ${cost}`} />
        )}
        <Pressable onPress={onClose} style={styles.close} testID="pack-close">
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

/** The shop buys by drag and drop: says how, where the Buy button was */
function DragHint({ text }: { text: string }) {
  return (
    <View style={styles.hint} testID="drag-hint">
      <IconText style={styles.hintText}>{text}</IconText>
    </View>
  );
}
