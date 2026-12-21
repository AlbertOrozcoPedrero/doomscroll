import { bustCue, cashOutCue, potSpeaker } from '../voiceCues';
import { GIRL_VOICES, VOICE_SLOTS } from '../girlVoices';
import { GIFT_GIRLS } from '../giftShop';
import { VOICE_CLIPS } from '../../components/voices.generated';

const posts = [
  { id: 'a', girl: 'hana' },
  { id: 'b', girl: 'yara' },
  { id: 'c', girl: 'hana' },
  { id: 'd', girl: 'yara' },
  { id: 'e' }, // no girl's picture
];

describe('who speaks in the night', () => {
  it('the girl with the most posts in the pot', () => {
    expect(potSpeaker(['a', 'b', 'c'], posts)).toBe('hana');
  });
  it('a tie goes to the girl whose post came last', () => {
    expect(potSpeaker(['a', 'b'], posts)).toBe('yara');
    expect(potSpeaker(['b', 'a'], posts)).toBe('hana');
    expect(potSpeaker(['a', 'b', 'c', 'd'], posts)).toBe('yara');
  });
  it('nobody, when no post is a girl\'s', () => {
    expect(potSpeaker(['e'], posts)).toBe(null);
    expect(cashOutCue(['e'], 999, 100, posts)).toBe(null);
    expect(bustCue([], posts)).toBe(null);
  });
});

describe('what she says', () => {
  it('a cash out worth half tonight\'s target is a jackpot, and always speaks', () => {
    expect(cashOutCue(['a'], 50, 100, posts)).toEqual({ girl: 'hana', slot: 'jackpot', always: true });
    expect(cashOutCue(['a'], 49, 100, posts)).toEqual({ girl: 'hana', slot: 'win', always: false });
  });
  it('a lost pot is a bust, and always speaks', () => {
    expect(bustCue(['b', 'a', 'd'], posts)).toEqual({ girl: 'yara', slot: 'bust', always: true });
  });
});

describe('every girl has her voice', () => {
  it('every girl in GIFT_GIRLS has a voice and all her clips', () => {
    for (const g of GIFT_GIRLS) {
      expect(GIRL_VOICES[g.id]).toBeDefined();
      for (const s of VOICE_SLOTS) expect(VOICE_CLIPS[g.id]?.[s]).toBeDefined();
    }
  });
});

describe('the cash out\'s ticks', () => {
  // (sound.ts reads assets through expo-audio, mocked in test/setup.js)
  const { tickAt, tickIndex, TICK_GAP_MS } = require('../../audio/sound');
  it('climb from the lowest to the highest across the pot, whatever its size', () => {
    expect(tickIndex(0, 20)).toBe(0);
    expect(tickIndex(19, 20)).toBe(11);
    expect(tickIndex(0, 1)).toBe(0);
    expect(tickIndex(2, 3)).toBe(11);
    const all = Array.from({ length: 20 }, (_, n) => tickIndex(n, 20));
    expect(all).toEqual([...all].sort((a, b) => a - b));
  });
  it('two landing together wait their turn', () => {
    expect(tickAt(1000, 995)).toBe(995 + TICK_GAP_MS);
    expect(tickAt(1000, 500)).toBe(1000);
  });
});
