/**
 * Something you can pick up and drag (state/drag.ts) from inside a scrolling list (the shop's grid):
 * hold it a moment to pick it up (a quick swipe still scrolls), then drag it to a drop zone. A tap
 * (no hold, no move) is `onTap`, with where the thing is on screen (for a popover pointing at it). While it's held, `onHeld(true)`: the list should stop scrolling.
 */
import { ReactNode, useRef } from 'react';
import { GestureResponderEvent, Platform, StyleProp, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { playSfx } from '../audio/sound';
import { DragPayload, useDrag } from '../state/drag';
import { Anchor, measureOrNull } from './Popover';

/** how long you hold before it's picked up */
export const HOLD_MS = 200;
/** moving this far before that is a scroll, not a pick-up */
const SLOP = 8;

export function DragSource({
  payload, onTap, onHeld, disabled, immediate = false, style, testID, accessibilityLabel, children,
}: {
  payload: () => DragPayload;
  onTap?: (anchor: Anchor | null) => void;
  onHeld?: (held: boolean) => void;
  disabled?: boolean;
  /** not in a scrolling list: a move picks it up right away (no hold needed) */
  immediate?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  children: ReactNode;
}) {
  const st = useRef({ timer: null as ReturnType<typeof setTimeout> | null, active: false, moved: false, x: 0, y: 0, x0: 0, y0: 0 });
  const view = useRef<React.ComponentRef<typeof View>>(null);
  const tap = () => measureOrNull(view, (a) => cb.current.onTap?.(a));
  const cb = useRef({ payload, onTap, onHeld, immediate });
  cb.current = { payload, onTap, onHeld, immediate };
  const clear = () => {
    if (st.current.timer) clearTimeout(st.current.timer);
    st.current.timer = null;
  };
  const finish = (drop: boolean) => {
    clear();
    const s = st.current;
    if (s.active) {
      s.active = false;
      if (drop) useDrag.getState().end();
      else useDrag.getState().cancel();
      cb.current.onHeld?.(false);
    } else if (drop && !s.moved) tap();
  };
  const page = (e: GestureResponderEvent) => ({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY });

  return (
    <View
      ref={view}
      collapsable={false}
      style={style}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onAccessibilityTap={tap}
      onStartShouldSetResponder={() => !disabled}
      onResponderGrant={(e) => {
        const p = page(e);
        st.current = { ...st.current, active: false, moved: false, x: p.x, y: p.y, x0: p.x, y0: p.y };
        clear();
        st.current.timer = setTimeout(() => {
          const s = st.current;
          if (s.moved) return;
          s.active = true;
          if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          playSfx('light');
          cb.current.onHeld?.(true);
          useDrag.getState().start(cb.current.payload(), s.x, s.y);
        }, HOLD_MS);
      }}
      onResponderMove={(e) => {
        const p = page(e);
        const s = st.current;
        s.x = p.x;
        s.y = p.y;
        if (s.active) return useDrag.getState().move(p.x, p.y);
        if (Math.abs(p.x - s.x0) > SLOP || Math.abs(p.y - s.y0) > SLOP) {
          clear();
          if (cb.current.immediate) {
            // nothing to scroll here: moving it picks it up
            s.active = true;
            cb.current.onHeld?.(true);
            useDrag.getState().start(cb.current.payload(), p.x, p.y);
            return;
          }
          s.moved = true; // a scroll: not a pick-up, not a tap
        }
      }}
      onResponderRelease={() => finish(true)}
      // once it's in your hand the list can't take the touch over (it scrolls only before that)
      onResponderTerminationRequest={() => !st.current.active}
      onResponderTerminate={() => finish(false)}
    >
      {children}
    </View>
  );
}
