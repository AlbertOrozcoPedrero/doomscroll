/** The 16 girls with an account. (Its own file, importing nothing of the game: the balance needs the characters.) */
import type { TypeId } from './types';

/**
 * The girls who bring the gifts: each works for a category (the posts she's in). Their cut-outs are
 * assets/girls/<id>.png (scripts/girl-cutouts.ts). Add a girl here as her pictures are made.
 */
export const GIFT_GIRLS = [
  { id: 'freya', name: 'Freya', handle: 'freya.lifts', category: 'fitness' },
  { id: 'kaede', name: 'Kaede', handle: 'kaede.captain', category: 'fitness' },
  { id: 'rin', name: 'Rin', handle: 'rin.zen', category: 'fitness' },
  { id: 'nia', name: 'Nia', handle: 'nia.trustme', category: 'fitness' },
  { id: 'hana', name: 'Hana', handle: 'hana.naps', category: 'pets' },
  { id: 'yara', name: 'Yara', handle: 'yara.squeaks', category: 'pets' },
  { id: 'pip', name: 'Pip', handle: 'pip.tweets', category: 'pets' },
  { id: 'sol', name: 'Sol', handle: 'sol.trains', category: 'pets' },
  { id: 'marisol', name: 'Marisol', handle: 'marisol.swims', category: 'travel' },
  { id: 'lena', name: 'Lena', handle: 'lena.hikes', category: 'travel' },
  { id: 'juno', name: 'Juno', handle: 'juno.snaps', category: 'travel' },
  { id: 'priya', name: 'Priya', handle: 'priya.sketches', category: 'travel' },
  { id: 'mei', name: 'Mei', handle: 'mei.after.dark', category: 'food' },
  { id: 'bianca', name: 'Bianca', handle: 'bianca.cooks', category: 'food' },
  { id: 'lulu', name: 'Lulu', handle: 'lulu.eats.cake', category: 'food' },
  { id: 'ama', name: 'Ama', handle: 'ama.pours', category: 'food' },
] as const satisfies readonly { id: string; name: string; handle: string; category: TypeId }[];
export type GiftGirl = (typeof GIFT_GIRLS)[number]['id'];
