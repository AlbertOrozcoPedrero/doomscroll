import { cashOutCue, potSpeaker } from '../voiceCues';
import { GIRL_VOICES, VOICE_SLOTS } from '../girlVoices';
import { GIFT_GIRLS } from '../giftShop';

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
  });
});

describe('what she says', () => {
  it('half tonight\'s target: her win line; all of it: her jackpot one; less: she is there, saying nothing', () => {
    expect(cashOutCue(['a'], 100, 100, posts)).toEqual({ girl: 'hana', slot: 'jackpot' });
    expect(cashOutCue(['a'], 99, 100, posts)).toEqual({ girl: 'hana', slot: 'win' });
    expect(cashOutCue(['a'], 50, 100, posts)).toEqual({ girl: 'hana', slot: 'win' });
    expect(cashOutCue(['a'], 49, 100, posts)).toEqual({ girl: 'hana', slot: 'idle' });
  });
});

describe('every girl has her lines', () => {
  it('every girl in GIFT_GIRLS has all her lines', () => {
    for (const g of GIFT_GIRLS) {
      expect(GIRL_VOICES[g.id]).toBeDefined();
      for (const s of VOICE_SLOTS) expect(GIRL_VOICES[g.id].lines[s].en).toBeTruthy();
    }
  });
});
