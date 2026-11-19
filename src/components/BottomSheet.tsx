import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

interface Props {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  testID?: string;
}

const ND = true;

/**
 * Bottom drawer: slides up, dims the screen, and closes by swiping it down
 * (or tapping outside). Drag past ~25% of its height or flick down to close.
 */
export function BottomSheet({ visible, onClose, children, testID }: Props) {
  const { height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const y = useRef(new Animated.Value(H)).current; // sheet offset (0 = fully open)
  const sheetH = useRef(H * 0.9);
  const scrollY = useRef(0);
  const cb = useRef(onClose);
  cb.current = onClose;

  useEffect(() => {
    if (visible) {
      setMounted(true);
      y.setValue(H);
      Animated.spring(y, { toValue: 0, friction: 10, tension: 70, useNativeDriver: ND }).start();
    } else if (mounted) {
      Animated.timing(y, { toValue: sheetH.current + 40, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: ND }).start(() => setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const close = () => {
    Animated.timing(y, { toValue: sheetH.current + 40, duration: 180, easing: Easing.in(Easing.quad), useNativeDriver: ND }).start(() => cb.current());
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        // drag down closes it, unless you're scrolling the content back up
        onMoveShouldSetPanResponderCapture: (_, g) => scrollY.current <= 0 && g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx),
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
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: dim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} testID="sheet-backdrop" />
      </Animated.View>
      <Animated.View
        // every drawer is the same size: 90% of the screen (content scrolls inside)
        style={[styles.sheet, { height: H * 0.9, transform: [{ translateY: y }] }]}
        onLayout={(e) => (sheetH.current = e.nativeEvent.layout.height)}
        testID={testID}
        {...pan.panHandlers}
      >
        <View style={styles.grabArea}>
          <View style={styles.handle} />
        </View>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
          scrollEventThrottle={16}
          onScroll={(e) => (scrollY.current = e.nativeEvent.contentOffset.y)}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 16, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 20, ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : {}) },
  grabArea: { alignItems: 'center', paddingTop: 10, paddingBottom: 12 },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border },
});
