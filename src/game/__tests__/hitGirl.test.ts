import { hitGirl, mostPosts } from '../hitGirl';

const posts = [
  { id: 'a', girl: 'hana' },
  { id: 'b', girl: 'yara' },
  { id: 'c', girl: 'hana' },
  { id: 'd', girl: 'yara' },
  { id: 'e' }, // no girl's picture
];

describe('who is there while a hit scores', () => {
  it('the girl with the most posts in the pot', () => {
    expect(mostPosts(['a', 'b', 'c'], posts)).toBe('hana');
  });
  it('a tie goes to the girl whose post came last', () => {
    expect(mostPosts(['a', 'b'], posts)).toBe('yara');
    expect(mostPosts(['b', 'a'], posts)).toBe('hana');
    expect(mostPosts(['a', 'b', 'c', 'd'], posts)).toBe('yara');
  });
  it('nobody, when no post is a girl\'s', () => {
    expect(mostPosts(['e'], posts)).toBe(null);
    expect(hitGirl(['e'], 999, 100, posts)).toBe(null);
  });
});

describe('how she looks', () => {
  it('half the target: she cheers; all of it: her jackpot look; less: hello', () => {
    expect(hitGirl(['a'], 100, 100, posts)).toEqual({ girl: 'hana', mood: 'jackpot' });
    expect(hitGirl(['a'], 99, 100, posts)).toEqual({ girl: 'hana', mood: 'win' });
    expect(hitGirl(['a'], 50, 100, posts)).toEqual({ girl: 'hana', mood: 'win' });
    expect(hitGirl(['a'], 49, 100, posts)).toEqual({ girl: 'hana', mood: 'hello' });
  });
});
