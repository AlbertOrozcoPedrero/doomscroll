/** Something the guided run can light up (state/guide.ts), wrapped. What already has a ref: useGuideSpot */
import { ReactNode, useRef } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { useGuideSpot } from '../state/guide';

export function GuideSpot({ id, style, children }: { id: string | null; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  useGuideSpot(id, ref);
  return <View ref={ref} collapsable={false} style={style}>{children}</View>;
}
