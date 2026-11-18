import * as Haptics from 'expo-haptics';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, PanResponderInstance, Platform, StyleSheet, View } from 'react-native';

interface Props {
  items: string[];
  rowHeight: number;
  gap?: number;
  /** `handle` is the drag grip; put it anywhere in the row */
  renderRow: (id: string, index: number, handle: ReactNode, dragging: boolean) => ReactNode;
  onReorder: (order: string[]) => void;
  /** Lets the parent disable scrolling while a row is being dragged */
  onDragStateChange?: (dragging: boolean) => void;
  testID?: string;
}

const haptic = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

/** Vertical drag-and-drop list. Grab a row by its ≡ handle and drop it in a new slot. */
export function DraggableList({ items, rowHeight, gap = 8, renderRow, onReorder, onDragStateChange, testID }: Props) {
  const slot = rowHeight + gap;
  const [order, setOrder] = useState(items);
  const [active, setActive] = useState<string | null>(null);
  const orderRef = useRef(order);
  const dragging = useRef<string | null>(null);
  const ys = useRef(new Map<string, Animated.Value>()).current;
  const lifts = useRef(new Map<string, Animated.Value>()).current;
  const responders = useRef(new Map<string, PanResponderInstance>()).current;
  const cb = useRef({ onReorder, onDragStateChange });
  cb.current = { onReorder, onDragStateChange };

  useEffect(() => {
    if (!dragging.current) {
      orderRef.current = items;
      setOrder(items);
    }
  }, [items]);

  const yFor = (id: string) => {
    if (!ys.has(id)) ys.set(id, new Animated.Value(Math.max(0, orderRef.current.indexOf(id)) * slot));
    return ys.get(id)!;
  };
  const liftFor = (id: string) => {
    if (!lifts.has(id)) lifts.set(id, new Animated.Value(0));
    return lifts.get(id)!;
  };

  useEffect(() => {
    order.forEach((id, i) => {
      if (id !== dragging.current) Animated.spring(yFor(id), { toValue: i * slot, useNativeDriver: false, friction: 8, tension: 90 }).start();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, slot]);

  const responderFor = (id: string) => {
    if (responders.has(id)) return responders.get(id)!;
    let startY = 0;
    const end = () => {
      const i = orderRef.current.indexOf(id);
      Animated.spring(yFor(id), { toValue: i * slot, useNativeDriver: false, friction: 8 }).start();
      Animated.spring(liftFor(id), { toValue: 0, useNativeDriver: false }).start();
      dragging.current = null;
      setActive(null);
      cb.current.onDragStateChange?.(false);
    };
    const r = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        dragging.current = id;
        setActive(id);
        startY = orderRef.current.indexOf(id) * slot;
        Animated.spring(liftFor(id), { toValue: 1, useNativeDriver: false }).start();
        cb.current.onDragStateChange?.(true);
        haptic();
      },
      onPanResponderMove: (_, g) => {
        const n = orderRef.current.length;
        const y = Math.max(-slot * 0.3, Math.min((n - 0.7) * slot, startY + g.dy));
        yFor(id).setValue(y);
        const target = Math.max(0, Math.min(n - 1, Math.round(y / slot)));
        const cur = orderRef.current.indexOf(id);
        if (target !== cur) {
          const next = orderRef.current.slice();
          next.splice(cur, 1);
          next.splice(target, 0, id);
          orderRef.current = next;
          setOrder(next);
          haptic();
        }
      },
      onPanResponderRelease: () => {
        end();
        cb.current.onReorder(orderRef.current);
      },
      onPanResponderTerminate: end,
    });
    responders.set(id, r);
    return r;
  };

  return (
    <View style={{ height: Math.max(0, order.length * slot - gap) }} testID={testID}>
      {order.map((id, i) => {
        const lift = liftFor(id);
        const handle = (
          <View {...responderFor(id).panHandlers} style={styles.handle} hitSlop={8} testID={`drag-${id}`}>
            <View style={styles.bar} />
            <View style={styles.bar} />
            <View style={styles.bar} />
          </View>
        );
        return (
          <Animated.View
            key={id}
            style={[
              styles.row,
              {
                height: rowHeight,
                zIndex: active === id ? 10 : 1,
                transform: [{ translateY: yFor(id) }, { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }],
                shadowOpacity: lift.interpolate({ inputRange: [0, 1], outputRange: [0, 0.45] }),
              },
            ]}
          >
            {renderRow(id, i, handle, active === id)}
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // userSelect: no text highlighting while dragging on web
  row: { position: 'absolute', left: 0, right: 0, top: 0, shadowColor: '#000', shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : {}) },
  handle: { width: 34, height: 44, alignItems: 'center', justifyContent: 'center', gap: 4 },
  bar: { width: 18, height: 2.5, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.45)' },
});
