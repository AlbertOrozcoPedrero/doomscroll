/**
 * A chip you can tap for what it is: a friend, an app, an item or a pack mentioned in the effects box.
 * The tooltip opens in its own transparent layer (a Modal) at the chip's place on screen, so it's always on
 * top (never behind the HUD or another post) and sits above the chip, so the thumb that tapped it doesn't cover it
 * (below it only when there's no room above).
 * Tap the chip again, or anywhere, to close it.
 */
import { ReactNode, useRef, useState } from 'react';
import { GestureResponderEvent, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { anchorFor } from './Popover';
import { colors } from '../theme';
import { RichText } from './Chips';

/** `card`: show this inside the tooltip instead of the title + text (e.g. the friend item itself) */
export function TipChip({ icon, label, title, text, card, testID }: { icon?: ReactNode; label: string; title?: string; text?: string; card?: ReactNode; testID?: string }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const size = useRef({ w: 0, h: 0 });
  const [at, setAt] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const { width: W, height: H } = useWindowDimensions();
  // where the chip is comes from the tap (finger position minus where on the chip): measuring the view is
  // wrong on iOS inside the feed, whose scroll is a native-driven animation
  const open = (e: GestureResponderEvent) => anchorFor(e, ref, size.current, setAt);
  // above the chip (the thumb is below it); below only when it's near the top of the screen
  const below = at ? at.y < 150 : false;
  return (
    <>
      <View
        ref={ref}
        collapsable={false}
        // a plain responder (not Pressable): it wins the touch over the box / the pager, on web too
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderRelease={(e) => (at ? setAt(null) : open(e))}
        onLayout={(e) => (size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={styles.chip}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        {/* (the inside takes no touches: the tap lands on the chip, so its position is the chip's) */}
        <View style={styles.chipInner} pointerEvents="none">
          {icon}
          <Text style={styles.chipText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      </View>
      {at && (
        <Modal transparent visible animationType="fade" onRequestClose={() => setAt(null)}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAt(null)} testID="tip-close">
            <View style={[styles.tip, below ? { top: at.y + at.h + 10 } : { bottom: H - at.y + 10 }]} testID="gift-tip">
              <View style={[styles.arrow, below ? { top: -7 } : { bottom: -7, transform: [{ rotate: '225deg' }] }, { left: Math.max(14, Math.min(W - 60, at.x + at.w / 2 - 16 - 7)) }]} />
              {card ?? (
                <>
                  <View style={styles.head}>
                    {icon}
                    <Text style={styles.title}>{title ?? label}</Text>
                  </View>
                  {!!text && <RichText text={text} size={14} iconTypes />}
                </>
              )}
            </View>
          </Pressable>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, maxWidth: 220 },
  chipInner: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  chipText: { color: '#fff', fontWeight: '800', fontSize: 13, flexShrink: 1 },
  tip: { position: 'absolute', left: 16, right: 16, backgroundColor: 'rgba(16,14,28,0.97)', borderRadius: 14, padding: 12, gap: 6, borderWidth: 1.5, borderColor: colors.accent2 ?? '#7c5cff' },
  arrow: { position: 'absolute', width: 14, height: 14, backgroundColor: 'rgba(16,14,28,0.97)', borderLeftWidth: 1.5, borderTopWidth: 1.5, borderColor: colors.accent2 ?? '#7c5cff', transform: [{ rotate: '45deg' }] },
  head: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { color: '#fff', fontWeight: '900', fontSize: 15 },
});
