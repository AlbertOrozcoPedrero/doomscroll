/**
 * The pair's own bedroom (assets/rooms at night, assets/mornings when you wake up), seen from the pillow. The picture is wider than a phone: it shows
 * from its right side, where the bedside table is, and the phone lies on that table.
 */
import { StyleSheet, View } from 'react-native';
import { CHARACTER_MAP } from '../../game/characters';
import { MORNING_ART, ROOM_ART } from '../gameArt.generated';
import type { TimeOfDay } from '../BedroomScene';
import { Pic } from '../Pic';

const PIC_W = 1024;
const PIC_H = 1536;
/** how far to the right the picture sits (0: its left edge at the screen's, 1: its right edge) */
const SIDE = 0.9;
/** the middle of the free spot on the table, in the picture (parts of its width and height), and the pictures where it's elsewhere */
const SPOT = { x: 0.83, y: 0.645 };
const SPOTS: Record<string, { x: number; y: number }> = {
  freya: { x: 0.84, y: 0.65 },
  hana: { x: 0.85, y: 0.63 },
  rin: { x: 0.83, y: 0.675 },
  yara: { x: 0.86, y: 0.68 },
  mei: { x: 0.87, y: 0.595 },
  ama: { x: 0.87, y: 0.595 },
  kaede: { x: 0.82, y: 0.615 },
  pip: { x: 0.79, y: 0.65 },
  bianca: { x: 0.86, y: 0.665 },
  lena: { x: 0.83, y: 0.625 },
  nia: { x: 0.77, y: 0.67 },
  sol: { x: 0.84, y: 0.625 },
  lulu: { x: 0.82, y: 0.635 },
  marisol: { x: 0.84, y: 0.685 },
  juno: { x: 0.8, y: 0.67 },
  priya: { x: 0.82, y: 0.665 },
};

/** The pair's room of a character: the girl's id (none: no picture) */
export function roomOf(character: string | undefined): string | null {
  const c = character ? CHARACTER_MAP[character] : undefined;
  const id = c ? (c.who === 'girl' ? c.id : c.pair) : null;
  return id && ROOM_ART[id] !== undefined ? id : null;
}

/** Where the picture lies on a screen this size */
function place(W: number, H: number) {
  const s = Math.max(W / PIC_W, H / PIC_H);
  const w = PIC_W * s;
  const h = PIC_H * s;
  return { left: (W - w) * SIDE, top: (H - h) / 2, width: w, height: h };
}

/** Where the phone lies, on the screen */
export function roomPhoneRest(room: string, W: number, H: number) {
  const p = place(W, H);
  const at = SPOTS[room] ?? SPOT;
  return { x: p.left + at.x * p.width, y: p.top + at.y * p.height };
}

export function RoomScene({ room, width, height, time = 'night' }: { room: string; width: number; height: number; time?: TimeOfDay }) {
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: '#060814' }]} testID={time === 'morning' ? `morning-room-${room}` : `room-${room}`}>
      <Pic source={(time === 'morning' ? MORNING_ART[room] : undefined) ?? ROOM_ART[room]} style={{ position: 'absolute', ...place(width, height) }} />
    </View>
  );
}
