/** A post's three numbers, always in this order: the dopamine it gives, how many times you've scrolled it away this run, and how many times you've liked it */
import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, short } from '../theme';
import { OutlinedText } from './AnimeText';
import { boxFill } from './boxFill';
import { Brain, Icon, ICON_COLOR } from './Icons';
import { CHEVRONS } from './ScrollsLeft';
import { tr } from '../i18n';

function Stat({ icon, value, color = '#fff', label, testID }: { icon: ReactNode; value: number | string; color?: string; label: string; testID: string }) {
  return (
    <View style={s.chip} accessible accessibilityLabel={label} testID={testID}>
      {icon}
      <OutlinedText style={[s.num, { color }]} stroke={2}>{value}</OutlinedText>
    </View>
  );
}

/** `dopamine`: a number, or a range ("3–5"); none (undefined): just the other two */
export function PostStats({ dopamine, scrolls = 0, likes = 0 }: { dopamine?: number | string; scrolls?: number; likes?: number }) {
  return (
    <>
      {dopamine !== undefined && <Stat icon={<Brain size={16} />} value={typeof dopamine === 'number' ? short(dopamine) : dopamine} color={typeof dopamine === 'number' && dopamine < 0 ? colors.danger : colors.dopamine} label={tr`${dopamine} Dopamine`} testID="chip-seen" />}
      <Stat
        icon={
          <Svg width={15} height={15} viewBox="0 0 24 24">
            <Path d={CHEVRONS} stroke="#fff" strokeWidth={3.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        }
        value={scrolls}
        label={tr`Scrolled away ${scrolls} times`}
        testID="chip-scrolled"
      />
      <Stat icon={<Icon name="heart" size={14} color={ICON_COLOR.heart} fill={ICON_COLOR.heart} shadow={false} />} value={likes} label={tr`Liked ${likes} times`} testID="chip-liked" />
    </>
  );
}

const s = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 11, borderWidth: 2, borderColor: '#fff', paddingHorizontal: 8, paddingVertical: 2, backgroundColor: boxFill('#ff9ec4') },
  num: { fontSize: 14, fontVariant: ['tabular-nums'] },
});
