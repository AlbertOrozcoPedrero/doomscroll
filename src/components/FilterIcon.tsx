import { StyleProp, Text, TextStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { FILTERS } from '../game/deck';
import type { FilterId } from '../game/types';

/** The filters whose mark is drawn (24×24): its lines, and what's filled in. The others' is a character (deck.ts `glyph`) */
const DRAWN: Partial<Record<FilterId, { lines: string; solid?: string; width: number }>> = {
  // a marker's scribble
  doodles: { lines: 'M2.6 15.5 8.2 5l.6 11.5L14.2 5.6l.4 11.6L21.4 7', width: 3 },
  // the sun going down
  goldhour: { solid: 'M6.6 15.5a5.4 5.4 0 0 1 10.8 0z', lines: 'M19.79 11.87L22.33 10.68M16.56 8.21L18.04 5.83M12 6.9L12 4.1M7.44 8.21L5.96 5.83M4.21 11.87L1.67 10.68M1.8 20.2h20.4', width: 2.4 },
};

/** A filter's mark, `size` like a letter's. `style`: for the ones that are a character */
export function FilterIcon({ filter, size, color = '#fff', style }: { filter: FilterId; size: number; color?: string; style?: StyleProp<TextStyle> }) {
  const d = DRAWN[filter];
  if (!d) return <Text style={[style, { color, fontSize: size }]}>{FILTERS[filter].glyph}</Text>;
  const px = Math.round(size * 1.15);
  return (
    <Svg width={px} height={px} viewBox="0 0 24 24" testID={`filter-icon-${filter}`}>
      {d.solid && <Path d={d.solid} fill={color} stroke={color} strokeWidth={1.6} strokeLinejoin="round" />}
      <Path d={d.lines} fill="none" stroke={color} strokeWidth={d.width} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
