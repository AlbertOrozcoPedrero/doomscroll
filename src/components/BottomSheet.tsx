import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { haptic } from '../haptics';
import { Pressable } from './Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GuideLayer } from './GuideLayer';
import { S } from './Sticker';
import { PopoverLayer } from './Popover';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** called once the sheet is fully gone (safe moment to open another modal) */
  onClosed?: () => void;
  children: ReactNode;
  /** Stays at the top (doesn't scroll), e.g. tabs */
  header?: ReactNode;
  /** Stays at the bottom (doesn't scroll), e.g. a main action */
  footer?: ReactNode;
  /** how tall it is (default, and at most: 90% of the screen) */
  height?: number;
  testID?: string;
}

const ND = true;

/**
 * Bottom drawer: slides up, dims the screen, and closes by swiping it down
 * (or tapping outside). Drag past ~25% of its height or flick down to close.
 */
export function BottomSheet({ visible, onClose, onClosed, children, header, footer, height, testID }: Props) {
  const { height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const y = useRef(new Animated.Value(H)).current; // sheet offset (0 = fully open)
  const sheetH = useRef(H * 0.9);
  const scrollY = useRef(0);
  const cb = useRef(onClose);
  cb.current = onClose;
  const closedCb = useRef(onClosed);
  closedCb.current = onClosed;
  /** the user already slid it away (drag / backdrop): no second close animation needed */
  const slidAway = useRef(false);
  /** while closing, the sheet ignores touches (no double taps on rows that are going away) */
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (visible) {
      slidAway.current = false;
      setClosing(false);
      setMounted(true);
      y.setValue(H);
      Animated.spring(y, { toValue: 0, friction: 10, tension: 70, useNativeDriver: ND }).start();
    } else if (mounted) {
      setClosing(true);
      const done = () => {
        setMounted(false);
        closedCb.current?.();
      };
      if (slidAway.current) done();
      else
        Animated.timing(y, { toValue: sheetH.current + 40, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: ND }).start(({ finished }) => {
          // reopened while closing: the open animation stopped this one, so stay mounted
          if (finished) done();
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const close = () => {
    if (closing) return;
    haptic('tap', 'back');
    setClosing(true);
    Animated.timing(y, { toValue: sheetH.current + 40, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: ND }).start(({ finished }) => {
      if (!finished) return;
      slidAway.current = true;
      cb.current();
    });
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        // drag down closes it, unless you're scrolling the content back up
        onMoveShouldSetPanResponderCapture: (_, g) => scrollY.current <= 0 && g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx),
        onStartShouldSetPanResponder: () => Platform.OS !== 'web',
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => y.setValue(g.dy > 0 ? g.dy : g.dy / 4), // rubber band upwards
        onPanResponderRelease: (_, g) => {
          if (g.dy > sheetH.current * 0.25 || g.vy > 0.9) close();
          else Animated.spring(y, { toValue: 0, friction: 8, useNativeDriver: ND }).start();
        },
        onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: ND }).start(),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  if (!mounted) return null;
  const dim = y.interpolate({ inputRange: [0, Math.max(1, sheetH.current)], outputRange: [1, 0], extrapolate: 'clamp' });

  return (
    <Modal visible transparent animationType="none" onRequestClose={close}>
      {/* (popovers opened from inside the drawer are drawn in it: a Modal is above the app's own layer) */}
      <PopoverLayer style={StyleSheet.absoluteFill}>
      <View style={StyleSheet.absoluteFill} pointerEvents={closing ? 'none' : 'auto'}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: dim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} testID="sheet-backdrop" />
      </Animated.View>
      <Animated.View
        // 90% of the screen, unless it has a height of its own (content scrolls inside)
        style={[styles.sheet, { height: Math.min(H * 0.9, height ?? H), transform: [{ translateY: y }] }]}
        onLayout={(e) => (sheetH.current = e.nativeEvent.layout.height)}
        testID={testID}
        // web: drag anywhere on the sheet. iOS/Android: the scroll view owns touches on the content,
        // so the sheet follows your finger from the top bar, and pulling the content down closes it.
        {...(Platform.OS === 'web' ? pan.panHandlers : {})}
      >
        <View style={styles.grabArea} {...(Platform.OS !== 'web' ? pan.panHandlers : {})}>
          <View style={styles.handle} />
        </View>
        {header}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: footer ? 12 : insets.bottom + 20 }}
          scrollEventThrottle={16}
          onScroll={(e) => (scrollY.current = e.nativeEvent.contentOffset.y)}
          // iOS: the content takes the touch, so pulling it down past the top (overscroll) closes the drawer too
          alwaysBounceVertical
          onScrollEndDrag={(e) => {
            const oy = e.nativeEvent.contentOffset.y;
            const vy = e.nativeEvent.velocity?.y ?? 0;
            if (oy < -60 || (oy < -10 && vy < -0.8)) close();
          }}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        {footer && <View style={{ paddingTop: 10, paddingBottom: insets.bottom + 12 }}>{footer}</View>}
      </Animated.View>
      </View>
      {/* (the guided run talks in it too) */}
      {!closing && <GuideLayer sheet />}
      </PopoverLayer>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: S.box, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderTopWidth: 3, borderColor: '#fff', paddingHorizontal: 16, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 20, ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : {}) },
  grabArea: { alignItems: 'center', paddingTop: 14, paddingBottom: 18, alignSelf: 'stretch' },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
});
