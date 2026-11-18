import Svg, { Path } from 'react-native-svg';

/** Line icons for the post's action column (24×24 grid, Instagram-like). */
export type IconName = 'heart' | 'flag' | 'bookmark' | 'share' | 'bag' | 'more' | 'exit';

const PATHS: Record<IconName, string> = {
  heart:
    'M12 20.5s-7.6-4.6-9.6-9.3C1 7.9 3.1 4.4 6.7 4.4c2.2 0 3.7 1.2 5.3 3.1 1.6-1.9 3.1-3.1 5.3-3.1 3.6 0 5.7 3.5 4.3 6.8-2 4.7-9.6 9.3-9.6 9.3z',
  flag: 'M5.5 21V4.5M5.5 4.5c3-1.6 5.6 1.6 8.6 0 1.6-.8 3-1 4.4-.6v9.2c-1.4-.4-2.8-.2-4.4.6-3 1.6-5.6-1.6-8.6 0',
  bookmark: 'M6.5 3.5h11a1 1 0 0 1 1 1v16.2l-6.5-4.4-6.5 4.4V4.5a1 1 0 0 1 1-1z',
  share: 'M21.5 2.5 10.6 13.4M21.5 2.5l-6.8 19-4.1-8.1-8.1-4.1 19-6.8z',
  bag: 'M5.2 8.5h13.6l-1 11.6a1.5 1.5 0 0 1-1.5 1.4H7.7a1.5 1.5 0 0 1-1.5-1.4zM8.8 8.5V7a3.2 3.2 0 0 1 6.4 0v1.5M9.5 13h5',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  exit: 'M13.5 4h4.5a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5h-4.5M9 16.5 4.5 12 9 7.5M4.5 12h10.5',
};

interface Props {
  name: IconName;
  size?: number;
  color?: string;
  /** Filled (active) state */
  fill?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 30, color = '#fff', fill, strokeWidth: sw = 2 }: Props) {
  const strokeWidth = name === 'more' ? 3.6 : sw;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {/* soft shadow so white icons read on bright posts */}
      <Path d={PATHS[name]} stroke="rgba(0,0,0,0.35)" strokeWidth={strokeWidth + 2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Path d={PATHS[name]} stroke={fill ?? color} strokeWidth={strokeWidth} fill={fill ?? 'none'} strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  );
}
