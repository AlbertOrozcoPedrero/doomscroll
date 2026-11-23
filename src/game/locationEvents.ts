/**
 * Location events: on some nights (any day; `bossNightsOnly` keeps them to Saturday / Sunday) something happens where you are and you have to
 * look up from the phone (swipe ← / →) and deal with it in the room before the timer runs out.
 *
 * Two kinds of cue:
 *   - 'phone': a notification on the phone (a coworker warning you…), shown like a real notification.
 *   - 'world': something happening around you (a knock, your legs…), shown as a comic-style "in the room"
 *     sticker, clearly not part of the phone.
 * Once you look up, the scene shows where to act (a pulsing ring with "Tap!" / "Tap fast!").
 *
 * Numbers (time, taps, reward, penalty) live in balance.ts → locationEvents. Each place has its own events.
 */
import type { Balance, PlayableEffect } from './balance';
import type { LocationId } from './locations';
import { pick, randInt, rngFor } from './rng';

/**
 * One place to act in the room. 'tap' (default): tap it (`taps` times). 'swipe': drag from it, toward `to` when set
 * (at least most of the way), any direction otherwise. `prop` is what you drag (drawn on the spot).
 * 'rub': put a finger on it and swipe back and forth fast without lifting: every change of direction is one of
 * the `taps` strokes; lifting the finger before the end starts the count again.
 */
export interface EventSpotDef {
  x: number;
  y: number;
  action?: 'tap' | 'swipe' | 'rub';
  to?: { x: number; y: number };
  prop?: 'ball' | 'ticket';
  /** overrides the event's `spotLabel` here (one event can be a tap on one side, a swipe on the other) */
  label?: string;
}

export interface LocationEventDef {
  id: string;
  location: LocationId;
  /** short name (practice screen tiles) */
  name: string;
  /** emoji for the practice screen tile */
  icon: string;
  /** line icon drawn in the UI */
  glyph: import('../components/iconPaths').IconName;
  source: 'phone' | 'world';
  /** the cue: for 'world' a big sound-effect title ("KNOCK KNOCK!"), for 'phone' the sender ("Coworker") */
  title: string;
  /** one line under the title: what's going on */
  text: string;
  /** what to do once you've looked up (shown on the look-around card) */
  task: string;
  /** label on the spot to touch */
  spotLabel: string;
  /** where to act, in scene coordinates; the first one not hidden by the lowered phone is used */
  spots: EventSpotDef[];
  /** shown after: won / lost */
  wonText: string;
  lostText: string;
}

export const LOCATION_EVENTS: LocationEventDef[] = [
  {
    id: 'bathroom.knock',
    location: 'bathroom',
    name: 'Knock knock',
    icon: '🚪',
    glyph: 'door',
    source: 'world',
    title: 'KNOCK KNOCK!',
    text: 'Someone’s at the bathroom door. “You OK in there?”',
    task: 'Tap the door to shout “Almost done!”',
    spotLabel: 'Tap!',
    spots: [{ x: 72, y: 340 }],
    wonText: '“Almost done!” They leave you alone.',
    lostText: 'No answer. They’re telling everyone you live in there now.',
  },
  {
    id: 'bathroom.legs',
    location: 'bathroom',
    name: 'Numb legs',
    icon: '🦵',
    glyph: 'knee',
    source: 'world',
    title: 'PINS & NEEDLES!',
    text: 'You’ve been sitting too long. Your legs are going numb.',
    task: 'Tap your knee fast to wake your legs up',
    spotLabel: 'Tap fast!',
    // left knee, right knee (whichever the lowered phone isn't covering)
    spots: [{ x: 104, y: 664 }, { x: 288, y: 664 }],
    wonText: 'Blood’s back. The tingling woke you up a bit.',
    lostText: 'Your legs gave out. The phone hit the floor.',
  },
  {
    id: 'bus.stop',
    location: 'bus',
    name: 'Your stop?',
    icon: '🚏',
    glyph: 'bus',
    source: 'world',
    title: 'NEXT STOP…',
    text: 'Wait. Is this your stop?! Check before you panic and get off.',
    task: 'Tap the line map: you’ve still got stops to go',
    spotLabel: 'Check!',
    // the line map under the window (BusScene LINE_MAP_SPOT)
    spots: [{ x: 78, y: 470 }],
    wonText: 'Phew. Four more stops. Back to the feed.',
    lostText: 'You panicked, got off, and waited in the cold for the next bus.',
  },
  {
    id: 'bus.ticket',
    location: 'bus',
    name: 'Tickets, please',
    icon: '🎫',
    glyph: 'tag',
    source: 'world',
    title: 'TICKETS, PLEASE!',
    text: 'An inspector is coming down the aisle with the validator.',
    task: 'Swipe your ticket from your pocket to the validator',
    spotLabel: 'Swipe!',
    // a pocket (whichever the lowered phone isn't on) → the validator (BusScene INSPECTOR_MACHINE)
    spots: [
      { x: 96, y: 680, action: 'swipe', prop: 'ticket', to: { x: 236, y: 520 } },
      { x: 300, y: 690, action: 'swipe', prop: 'ticket', to: { x: 236, y: 520 } },
    ],
    wonText: 'Beep. Valid. The inspector nods and moves on.',
    lostText: 'Too slow: a fine. Very expensive scrolling.',
  },
  {
    id: 'couch.pet',
    location: 'couch',
    name: 'Pet the dog',
    icon: '🐶',
    glyph: 'heart',
    source: 'world',
    title: 'SNIFF SNIFF!',
    text: 'Your dog shoved its head onto your lap. It wants scratches. Now.',
    task: 'Scratch the dog: swipe back and forth fast, don’t lift your finger',
    spotLabel: 'Scratch!',
    // the dog's head on your lap (CouchScene PET_HEAD): whichever side of it the lowered phone isn't covering
    spots: [
      { x: 174, y: 684, action: 'rub' },
      { x: 224, y: 684, action: 'rub' },
    ],
    wonText: 'Good dog. Its back leg is kicking like crazy. Your brain liked that too.',
    lostText: 'You stopped. The dog let out the saddest sigh in history and lay on your feet.',
  },
  {
    id: 'couch.fight',
    location: 'couch',
    name: 'Pet fight',
    icon: '🐾',
    glyph: 'burst',
    source: 'world',
    title: 'HISSS! WOOF WOOF!',
    text: 'The cat and the dog are at it again. Fur is flying.',
    task: 'Tap the fight a few times to split them up',
    spotLabel: 'Split!',
    // the fight cloud on the rug in front of the couch (CouchScene FIGHT)
    spots: [{ x: 196, y: 556 }],
    wonText: 'Separated. The cat is sulking on the armrest, the dog pretends nothing happened.',
    lostText: 'They knocked your mug off the table. Everyone’s wet and nobody’s sorry.',
  },
  {
    id: 'couch.still',
    location: 'couch',
    name: 'Still watching?',
    icon: '📺',
    glyph: 'tv',
    source: 'world',
    title: 'ARE YOU STILL WATCHING?',
    text: 'Your show just paused itself. Nobody answers, the TV turns off, and the room goes dark.',
    task: 'Tap Yes on the TV',
    spotLabel: 'Yes!',
    // the TV's Yes button (CouchScene TV)
    spots: [{ x: 229, y: 412 }],
    wonText: 'Yes. Obviously. The glow stays on.',
    lostText: 'The TV went to sleep. In the dark, so did you, almost.',
  },
  {
    id: 'office.boss',
    location: 'office',
    name: 'Boss incoming',
    icon: '👔',
    glyph: 'monitor',
    source: 'phone',
    title: 'Coworker',
    text: 'Boss is heading to your desk and your screensaver is on. LOOK BUSY.',
    task: 'Wake your screen: tap the keyboard or swipe the mouse',
    spotLabel: 'Tap!',
    // the keyboard (left) or the mouse (right): whichever side the lowered phone isn't on
    spots: [
      { x: 143, y: 676, label: 'Tap!' },
      { x: 270, y: 680, action: 'swipe', label: 'Swipe!' },
    ],
    wonText: 'Spreadsheet up just in time. You look incredibly busy.',
    lostText: 'Boss saw the bouncing logo. “Can we talk tomorrow?”',
  },
];

export const LOCATION_EVENT_MAP: Record<string, LocationEventDef> = Object.fromEntries(LOCATION_EVENTS.map((e) => [e.id, e]));
export const eventsFor = (location: LocationId) => LOCATION_EVENTS.filter((e) => e.location === location);

/** The numbers for one event (time, taps, reward, penalty) */
export const eventTuning = (b: Balance, id: string): Balance['locationEvents']['events'][string] => b.locationEvents.events[id];

/** Tonight's event, if the place has any (any night, or only boss nights if `bossNightsOnly`): which one and on which post it starts. */
export function rollLocationEvent(b: Balance, seed: number, location: LocationId, bossNight: boolean): { id: string; at: number } | null {
  const list = eventsFor(location).filter((e) => b.locationEvents.events[e.id]);
  if (!list.length || (b.locationEvents.bossNightsOnly && !bossNight)) return null;
  const rng = rngFor(seed, 'locevent');
  if (rng() >= b.locationEvents.chance) return null;
  return { id: pick(rng, list).id, at: randInt(rng, b.locationEvents.slotMin, b.locationEvents.slotMax) };
}

export type { PlayableEffect };
