import { loadQueue } from '../loadQueue';

/** a loader that waits until it's told each picture is there */
function slow() {
  const started: string[] = [];
  const end = new Map<string, (ok: boolean) => void>();
  const ask = loadQueue((key) => {
    started.push(key);
    return new Promise((res, rej) => end.set(key, (ok) => (ok ? res(null) : rej(new Error('no')))));
  });
  const finish = async (key: string, ok = true) => {
    end.get(key)!(ok);
    await new Promise((r) => setImmediate(r));
  };
  return { ask, started, finish };
}

it('the less urgent, the fewer at a time; an urgent one never waits for them', () => {
  const { ask, started } = slow();
  void ask(['l1', 'l2', 'l3'], 'later');
  expect(started).toEqual(['l1', 'l2']);
  void ask(['n1', 'n2', 'n3'], 'next');
  expect(started).toEqual(['l1', 'l2', 'n1', 'n2']);
  void ask(['now'], 'now');
  expect(started[4]).toBe('now');
});

it('the most urgent goes first, and one asked for again gets as urgent as that', async () => {
  const { ask, started, finish } = slow();
  void ask(['l1', 'l2', 'l3', 'l4'], 'later');
  void ask(['l4'], 'now');
  expect(started).toEqual(['l1', 'l2', 'l4']);
  void ask(['n1', 'n2'], 'next');
  await finish('l1');
  expect(started).toEqual(['l1', 'l2', 'l4', 'n1', 'n2']);
});

it('is done when all of them are, the failed ones too', async () => {
  const { ask, finish } = slow();
  let done = false;
  void ask(['a', 'b'], 'now').then(() => (done = true));
  await finish('a', false);
  expect(done).toBe(false);
  await finish('b');
  expect(done).toBe(true);
});
