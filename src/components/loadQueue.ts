/**
 * One queue for every picture loaded ahead of time: what's on screen first (`now`), then the next screen (`next`), then
 * the rest (`later`). The less urgent, the fewer at a time, so there's always room for a picture you're waiting for.
 */
export type Level = 'now' | 'next' | 'later';
const ORDER: Record<Level, number> = { now: 0, next: 1, later: 2 };
/** how many load at once, at most, for one of this level to start */
const AT_ONCE = [6, 4, 2];

interface Job {
  key: string;
  level: number;
  done: Promise<void>;
  end: () => void;
}

/** `load` gets one picture (if it fails, the queue goes on). Asked again while it waits: the same one, as urgent as the most urgent ask. */
export function loadQueue(load: (key: string) => Promise<unknown>) {
  const jobs = new Map<string, Job>();
  let waiting: Job[] = [];
  let loading = 0;
  const start = () => {
    while (waiting.length) {
      const job = waiting.reduce((a, b) => (b.level < a.level ? b : a));
      if (loading >= AT_ONCE[job.level]) return;
      waiting = waiting.filter((j) => j !== job);
      loading++;
      const over = () => {
        loading--;
        jobs.delete(job.key);
        job.end();
        start();
      };
      load(job.key).then(over, over);
    }
  };
  return (keys: string[], level: Level): Promise<void> => {
    const mine = keys.map((key) => {
      let job = jobs.get(key);
      if (job) job.level = Math.min(job.level, ORDER[level]);
      else {
        let end = () => {};
        const done = new Promise<void>((r) => (end = r));
        job = { key, level: ORDER[level], done, end };
        jobs.set(key, job);
        waiting.push(job);
      }
      return job.done;
    });
    start();
    return Promise.all(mine).then(() => {});
  };
}
