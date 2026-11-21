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
import { describeChoice } from '../game/shop';
import { SaveData, ShopOffer } from '../game/types';
import { colors } from '../theme';
import { tourRef } from '../tour/tour';
import { TourOverlay } from '../tour/TourOverlay';
import { RichText } from './Chips';
import { IconText } from './Icons';
import { bagSpotFallback, bagTarget } from './ItemFly';
import { CardFace, choiceEffect, floatCardW, stopAndRead, UsedCard } from './PackFloating';

const ND = Platform.OS !== 'web';
/** the card in the dialog: as big as a pack card in the middle when it's being used */
const SHOWN_SCALE = 1.4;
/** how far the card floats up / down */
const BOB = 3;
const KIND_TITLE: Record<string, string> = { friends: 'Friend suggestion', items: 'Item', phone: 'Account upgrade', feed: 'Feed tweak', category: 'Category upgrade' };

type Rect = { x: number; y: number; w: number; h: number };

export function OfferDialog({ offer, save, cost, onBuy, onClose }: { offer: ShopOffer | null; save: SaveData; cost: number | null; onBuy: () => void; onClose: () => void }) {
  if (!offer) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <OfferBody key={offer.id} offer={offer} save={save} cost={cost} onBuy={onBuy} onClose={onClose} />
      <TourOverlay layer="modal" />
    </Modal>
  );
}

function OfferBody({ offer, save, cost, onBuy, onClose }: { offer: ShopOffer; save: SaveData; cost: number | null; onBuy: () => void; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const c = describeChoice(offer.kind, offer.key, save);
  const can = !offer.sold && cost !== null && save.dopamine >= cost;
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

  const label = offer.sold
    ? owned ? 'Levelled up' : 'Sold'
    : cost === null
      ? offer.kind === 'friends' ? 'Friends full' : 'Full'
      : `${offer.kind === 'friends' ? (owned ? 'Level up' : 'Add') : 'Buy'} · 🧠 ${cost}`;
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
        <Pressable disabled={!can || !!using} onPress={() => void buy()} style={[styles.buy, (!can || !!using) && { opacity: 0.4 }]} ref={tourRef(`buy-${offer.id}`)} testID={`buy-${offer.id}`} accessibilityLabel={label}>
          <IconText style={styles.buyText}>{label}</IconText>
        </Pressable>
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
              onBuy();
            }}
          />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: 'rgba(5,5,12,0.94)' },
  title: { position: 'absolute', left: 0, right: 0, color: colors.text, fontWeight: '900', fontSize: 22, textAlign: 'center' },
  glow: { borderRadius: 16, shadowColor: '#ffcc33', shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24, gap: 10 },
  buy: { backgroundColor: colors.accent, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  buyText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  close: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 16, paddingVertical: 13, alignItems: 'center', backgroundColor: '#1d1c29' },
  closeText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
