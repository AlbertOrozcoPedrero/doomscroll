import { DurableObject } from 'cloudflare:workers';

import { ART_IDS, BAD_PIC_IDS, BOY_PIC_IDS } from '../../src/game/artIds.generated';

/**
 * The game's server: the gallery's votes and the players' feedback. It never knows who sent them.
 *
 * Votes: one per phone and picture, a like or a dislike.
 *
 *   POST /votes  { phone, votes: [{ pic, vote }] }    the phone's votes now (src/state/votes.ts): 1 (like), -1 (dislike)
 *                                                     or 0 (taken back). `phone` is its scrambled id (src/state/phone.ts).
 *                                                     They replace what that phone had, so a repeat changes nothing.
 *   GET  /votes  { "hana-7": { likes, dislikes }, … }   for everyone: the gallery shows them (and scripts/votes.ts)
 *
 * Feedback: what people write in Settings, kept here for good (scripts/feedback.ts has a copy, with what was done about each).
 *   POST   /feedback  { id, phone, text, version }    `id` is random: the same one sent again (the answer got lost) counts once.
 *                                                     `phone`, as above, is only for the daily limit: it isn't kept with the message
 *   GET    /feedback?after=<n>  (Authorization: Bearer READ_KEY)            [{ n, id, at, version, text }, …] after message n, 500 at most
 *   DELETE /feedback  (READ_KEY)  { ids }             only for someone who asks us to delete what they wrote
 *
 * Against cheating: a script can make up phones, so each internet address has a limit a minute (LIMIT) and a day (Daily).
 * A phone over it isn't lost: it gets a 429 and sends its votes again later. Real phones can share an address (a home,
 * a mobile network), so the limits are far above what one needs.
 */
interface Env {
  TALLY: DurableObjectNamespace<Tally>;
  FEEDBACK: DurableObjectNamespace<Feedback>;
  LIMIT: RateLimit;
  /** `npx wrangler secret put READ_KEY` (here, in dev: .dev.vars) */
  READ_KEY?: string;
}
type Vote = -1 | 0 | 1;
interface Change { pic: string; vote: Vote }

const MAX_CHANGES = 100;
/** a day, from one address: phones that had never voted, votes changed, messages; and messages from one phone */
const DAILY = { phones: 40, votes: 5000, messages: 20, phoneMessages: 5 };
/** after this many votes no new ones are taken: they'd still fit in the free plan's 1 GB */
const MAX_VOTES = 5_000_000;

/**
 * What each address (or phone, for its messages) did today. It's never written down: only a scramble of it with a random word that
 * changes every day, and both are deleted the day after, so nobody can turn it back.
 */
class Daily extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS words (day TEXT PRIMARY KEY, word TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS used (day TEXT NOT NULL, who TEXT NOT NULL, what TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, who, what)) WITHOUT ROWID;
    `);
  }

  protected async today(address: string): Promise<{ day: string; who: string }> {
    const day = new Date().toISOString().slice(0, 10);
    const sql = this.ctx.storage.sql;
    let word = sql.exec<{ word: string }>('SELECT word FROM words WHERE day = ?', day).toArray()[0]?.word;
    if (!word) {
      word = crypto.randomUUID();
      sql.exec('INSERT INTO words (day, word) VALUES (?, ?)', day, word);
      await this.ctx.storage.setAlarm(Date.parse(day) + 24 * 60 * 60 * 1000 + 60_000);
    }
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${word} ${address}`));
    return { day, who: [...new Uint8Array(hash).slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('') };
  }

  /** Counts `n` more of something, or says no: that address had enough today */
  protected spend({ day, who }: { day: string; who: string }, what: keyof typeof DAILY, n: number): boolean {
    const sql = this.ctx.storage.sql;
    const used = sql.exec<{ n: number }>('SELECT n FROM used WHERE day = ? AND who = ? AND what = ?', day, who, what).toArray()[0]?.n ?? 0;
    if (used + n > DAILY[what]) return false;
    sql.exec('INSERT OR REPLACE INTO used (day, who, what, n) VALUES (?, ?, ?, ?)', day, who, what, used + n);
    return true;
  }

  async alarm(): Promise<void> {
    const day = new Date().toISOString().slice(0, 10);
    this.ctx.storage.sql.exec('DELETE FROM used WHERE day < ?', day);
    this.ctx.storage.sql.exec('DELETE FROM words WHERE day < ?', day);
  }
}

export class Tally extends Daily {
  /** the totals, until a vote changes them: every gallery that opens asks for them */
  private known: Record<string, { likes: number; dislikes: number }> | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // (`pics` and `sent`, from before votes had a phone, may still be there: nothing reads them)
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS votes (phone TEXT NOT NULL, pic TEXT NOT NULL, vote INTEGER NOT NULL, PRIMARY KEY (phone, pic)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS totals (pic TEXT PRIMARY KEY, likes INTEGER NOT NULL DEFAULT 0, dislikes INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
    `);
  }

  /** false: not now, that address had enough today */
  async count(phone: string, votes: Change[], address: string): Promise<boolean> {
    const today = await this.today(address);
    const sql = this.ctx.storage.sql;
    return this.ctx.storage.transactionSync(() => {
      const had = new Map(sql.exec<{ pic: string; vote: number }>('SELECT pic, vote FROM votes WHERE phone = ?', phone).toArray().map((v) => [v.pic, v.vote]));
      const changed = votes.filter((v) => (had.get(v.pic) ?? 0) !== v.vote);
      if (!changed.length) return true;
      if (!had.size) {
        const all = sql.exec<{ n: number | null }>('SELECT SUM(likes + dislikes) AS n FROM totals').one().n ?? 0;
        if (all >= MAX_VOTES || !this.spend(today, 'phones', 1)) return false;
      }
      if (!this.spend(today, 'votes', changed.length)) return false;
      for (const { pic, vote } of changed) {
        const before = had.get(pic) ?? 0;
        // (taken back: the row stays as 0, so the phone isn't a new one next time)
        sql.exec('INSERT OR REPLACE INTO votes (phone, pic, vote) VALUES (?, ?, ?)', phone, pic, vote);
        sql.exec('INSERT OR IGNORE INTO totals (pic) VALUES (?)', pic);
        sql.exec('UPDATE totals SET likes = likes + ?, dislikes = dislikes + ? WHERE pic = ?', +(vote === 1) - +(before === 1), +(vote === -1) - +(before === -1), pic);
      }
      this.known = null;
      return true;
    });
  }

  totals(): Record<string, { likes: number; dislikes: number }> {
    if (this.known) return this.known;
    const rows = this.ctx.storage.sql.exec<{ pic: string; likes: number; dislikes: number }>('SELECT * FROM totals WHERE likes + dislikes > 0 ORDER BY pic').toArray();
    return (this.known = Object.fromEntries(rows.map(({ pic, ...n }) => [pic, n])));
  }
}

interface Message { id: string; at: number; version: string; text: string }
const MAX_TEXT = 1000;
/** after this many no more are taken: they'd still fit in the free plan's 1 GB */
const MAX_MESSAGES = 200_000;
const PAGE = 500;

export class Feedback extends Daily {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS messages (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, at INTEGER NOT NULL, version TEXT NOT NULL, text TEXT NOT NULL)');
  }

  /** the HTTP answer: 429, that phone or address had enough today; 503, full */
  async add(m: Message, phone: string, address: string): Promise<204 | 429 | 503> {
    const [today, itsPhone] = [await this.today(address), await this.today(`phone ${phone}`)];
    const sql = this.ctx.storage.sql;
    if (sql.exec('SELECT 1 FROM messages WHERE id = ?', m.id).toArray().length) return 204;
    if ((sql.exec<{ n: number | null }>('SELECT MAX(n) AS n FROM messages').one().n ?? 0) >= MAX_MESSAGES) return 503;
    if (!this.spend(itsPhone, 'phoneMessages', 1) || !this.spend(today, 'messages', 1)) return 429;
    sql.exec('INSERT OR IGNORE INTO messages (id, at, version, text) VALUES (?, ?, ?, ?)', m.id, m.at, m.version, m.text);
    return 204;
  }

  after(n: number): (Message & { n: number })[] {
    return this.ctx.storage.sql.exec<Message & { n: number } & Record<string, SqlStorageValue>>('SELECT n, id, at, version, text FROM messages WHERE n > ? ORDER BY n LIMIT ?', n, PAGE).toArray();
  }

  remove(ids: string[]): void {
    this.ctx.storage.transactionSync(() => ids.forEach((id) => this.ctx.storage.sql.exec('DELETE FROM messages WHERE id = ?', id)));
  }
}

const isId = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9]{8,40}$/.test(x);
const isPhone = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f]{32}$/.test(x);
const isVote = (v: unknown): v is Vote => v === 1 || v === 0 || v === -1;
/** The characters in the game when this was published (server/README.md: publish it again with a new one) */
const WHO = new Set([ART_IDS, BOY_PIC_IDS, BAD_PIC_IDS].flatMap((ids) => Object.values(ids).flat()).map((id) => id.replace(/-\d+$/, '')));
const isPic = (x: unknown): x is string => typeof x === 'string' && /^[a-z]+-[1-9]\d?$/.test(x) && WHO.has(x.replace(/-\d+$/, ''));
/** The votes a phone sent, or null if it isn't that */
function readVotes(body: unknown): { phone: string; votes: Change[] } | null {
  const { phone, votes } = (body ?? {}) as { phone?: unknown; votes?: unknown };
  if (!isPhone(phone)) return null;
  if (!Array.isArray(votes) || !votes.length || votes.length > MAX_CHANGES) return null;
  const ok = votes.every((v: Partial<Change> | null) => isPic(v?.pic) && isVote(v?.vote));
  // (each picture once)
  return ok && new Set(votes.map((v: Change) => v.pic)).size === votes.length ? { phone, votes } : null;
}

function readMessage(body: unknown): { phone: string; message: Message } | null {
  const { id, phone, text, version } = (body ?? {}) as { id?: unknown; phone?: unknown; text?: unknown; version?: unknown };
  if (!isId(id) || !isPhone(phone) || typeof text !== 'string' || !text.trim() || text.length > MAX_TEXT) return null;
  if (typeof version !== 'string' || !/^[\w.+-]{1,20}$/.test(version)) return null;
  return { phone, message: { id, at: Date.now(), version, text: text.trim() } };
}

/** Whoever has the key: us */
async function isUs(req: Request, env: Env): Promise<boolean> {
  const given = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1];
  if (!env.READ_KEY || !given) return false;
  const hash = (s: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  const [a, b] = await Promise.all([hash(given), hash(env.READ_KEY)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

/** Who's asking, for the limits. An IPv6 home has billions of addresses: its first half is what says which home */
function addressOf(req: Request): string {
  const ip = req.headers.get('CF-Connecting-IP') ?? '';
  if (!ip.includes(':')) return ip;
  const [start, end] = ip.split('::');
  const left = start ? start.split(':') : [];
  const right = end ? end.split(':') : [];
  const all = end === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return all.slice(0, 4).join(':');
}

// (the web version, for testing, asks from another address)
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' };
const empty = (status: number) => new Response(null, { status, headers: CORS });

export default {
  async fetch(req, env): Promise<Response> {
    const { pathname, searchParams } = new URL(req.url);
    if (pathname !== '/votes' && pathname !== '/feedback') return empty(404);
    const votes = pathname === '/votes';
    if (req.method === 'OPTIONS') return empty(204);
    if (req.method !== 'POST' && !(votes && req.method === 'GET') && !(await isUs(req, env))) return empty(401);
    const address = addressOf(req);
    // (reading has its own count: looking at the gallery never stops a vote)
    if (!(await env.LIMIT.limit({ key: `${req.method} ${address}` })).success) return empty(429);
    const tally = env.TALLY.getByName('all');
    const feedback = env.FEEDBACK.getByName('all');
    if (req.method === 'GET') return Response.json(await (votes ? tally.totals() : feedback.after(Number(searchParams.get('after')) || 0)), { headers: CORS });

    const text = await req.text();
    let body: unknown = null;
    try {
      if (text.length <= 20_000) body = JSON.parse(text);
    } catch {}
    if (req.method === 'POST' && votes) {
      const sent = readVotes(body);
      if (!sent) return empty(400);
      return empty((await tally.count(sent.phone, sent.votes, address)) ? 204 : 429);
    }
    if (req.method === 'POST') {
      const sent = readMessage(body);
      if (!sent) return empty(400);
      return empty(await feedback.add(sent.message, sent.phone, address));
    }
    if (req.method === 'DELETE' && !votes) {
      const ids = (body as { ids?: unknown } | null)?.ids;
      if (!Array.isArray(ids) || ids.length > PAGE || !ids.every(isId)) return empty(400);
      await feedback.remove(ids);
      return empty(204);
    }
    return empty(405);
  },
} satisfies ExportedHandler<Env>;
