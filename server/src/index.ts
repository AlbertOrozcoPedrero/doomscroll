import { DurableObject } from 'cloudflare:workers';

/**
 * The game's server: the gallery's votes and the players' feedback. Neither says who sent it.
 *
 * Votes: two numbers per picture, how many like it and how many don't.
 *
 *   POST /votes  { id, votes: [{ pic, from, to }] }   what changed on one phone (src/state/votes.ts): from / to are
 *                                                     1 (like), -1 (dislike) or 0 (none). `id` is random, a new one each
 *                                                     time: the same one sent again (the answer got lost) counts once.
 *   GET  /votes  (Authorization: Bearer READ_KEY)     { "hana-7": { likes, dislikes }, … } for scripts/votes.ts
 *
 * Feedback: what people write in Settings, kept here for good (scripts/feedback.ts has a copy, with what was done about each).
 *   POST   /feedback  { id, text, version }           `id` as above
 *   GET    /feedback?after=<n>  (READ_KEY)            [{ n, id, at, version, text }, …] after message n, 500 at most
 *   DELETE /feedback  (READ_KEY)  { ids }             only for someone who asks us to delete what they wrote
 */
interface Env {
  TALLY: DurableObjectNamespace<Tally>;
  FEEDBACK: DurableObjectNamespace<Feedback>;
  LIMIT: RateLimit;
  /** `npx wrangler secret put READ_KEY` (here, in dev: .dev.vars) */
  READ_KEY?: string;
}
type Vote = -1 | 0 | 1;
interface Change { pic: string; from: Vote; to: Vote }

const MAX_CHANGES = 100;
/** more pictures than the game will ever have: made-up ids can't fill the storage */
const MAX_PICS = 5000;
const KEEP_IDS_MS = 30 * 24 * 60 * 60 * 1000;

export class Tally extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS pics (pic TEXT PRIMARY KEY, likes INTEGER NOT NULL DEFAULT 0, dislikes INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS sent (id TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID;
    `);
  }

  async count(id: string, changes: Change[]): Promise<void> {
    const sql = this.ctx.storage.sql;
    this.ctx.storage.transactionSync(() => {
      if (sql.exec('SELECT 1 FROM sent WHERE id = ?', id).toArray().length) return;
      sql.exec('INSERT INTO sent (id, at) VALUES (?, ?)', id, Date.now());
      const known = sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM pics').one().n;
      for (const { pic, from, to } of changes) {
        const likes = +(to === 1) - +(from === 1);
        const dislikes = +(to === -1) - +(from === -1);
        if (known < MAX_PICS) sql.exec('INSERT OR IGNORE INTO pics (pic) VALUES (?)', pic);
        sql.exec('UPDATE pics SET likes = MAX(0, likes + ?), dislikes = MAX(0, dislikes + ?) WHERE pic = ?', likes, dislikes, pic);
      }
    });
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + KEEP_IDS_MS);
  }

  /** The ids are only there to spot a repeat: the old ones go */
  async alarm(): Promise<void> {
    this.ctx.storage.sql.exec('DELETE FROM sent WHERE at < ?', Date.now() - KEEP_IDS_MS);
    if (this.ctx.storage.sql.exec('SELECT 1 FROM sent LIMIT 1').toArray().length) await this.ctx.storage.setAlarm(Date.now() + KEEP_IDS_MS);
  }

  totals(): Record<string, { likes: number; dislikes: number }> {
    const rows = this.ctx.storage.sql.exec<{ pic: string; likes: number; dislikes: number }>('SELECT * FROM pics ORDER BY pic').toArray();
    return Object.fromEntries(rows.map(({ pic, ...n }) => [pic, n]));
  }
}

interface Message { id: string; at: number; version: string; text: string }
const MAX_TEXT = 1000;
/** after this many no more are taken: they'd still fit in the free plan's 1 GB */
const MAX_MESSAGES = 200_000;
const PAGE = 500;

export class Feedback extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS messages (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, at INTEGER NOT NULL, version TEXT NOT NULL, text TEXT NOT NULL)');
  }

  add(m: Message): boolean {
    const sql = this.ctx.storage.sql;
    if ((sql.exec<{ n: number | null }>('SELECT MAX(n) AS n FROM messages').one().n ?? 0) >= MAX_MESSAGES) return false;
    sql.exec('INSERT OR IGNORE INTO messages (id, at, version, text) VALUES (?, ?, ?, ?)', m.id, m.at, m.version, m.text);
    return true;
  }

  after(n: number): (Message & { n: number })[] {
    return this.ctx.storage.sql.exec<Message & { n: number } & Record<string, SqlStorageValue>>('SELECT n, id, at, version, text FROM messages WHERE n > ? ORDER BY n LIMIT ?', n, PAGE).toArray();
  }

  remove(ids: string[]): void {
    this.ctx.storage.transactionSync(() => ids.forEach((id) => this.ctx.storage.sql.exec('DELETE FROM messages WHERE id = ?', id)));
  }
}

const isId = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9]{8,40}$/.test(x);
const isVote = (v: unknown): v is Vote => v === 1 || v === 0 || v === -1;
/** The votes a phone sent, or null if it isn't that */
function readVotes(body: unknown): { id: string; votes: Change[] } | null {
  const { id, votes } = (body ?? {}) as { id?: unknown; votes?: unknown };
  if (!isId(id)) return null;
  if (!Array.isArray(votes) || !votes.length || votes.length > MAX_CHANGES) return null;
  const ok = votes.every((v: Partial<Change> | null) => typeof v?.pic === 'string' && /^[a-z]{1,20}-\d{1,3}$/.test(v.pic) && isVote(v.from) && isVote(v.to));
  return ok ? { id, votes } : null;
}

function readMessage(body: unknown): Message | null {
  const { id, text, version } = (body ?? {}) as { id?: unknown; text?: unknown; version?: unknown };
  if (!isId(id) || typeof text !== 'string' || !text.trim() || text.length > MAX_TEXT) return null;
  if (typeof version !== 'string' || !/^[\w.+-]{1,20}$/.test(version)) return null;
  return { id, at: Date.now(), version, text: text.trim() };
}

/** Whoever has the key: us */
async function isUs(req: Request, env: Env): Promise<boolean> {
  const given = /^Bearer (.+)$/.exec(req.headers.get('Authorization') ?? '')?.[1];
  if (!env.READ_KEY || !given) return false;
  const hash = (s: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  const [a, b] = await Promise.all([hash(given), hash(env.READ_KEY)]);
  return crypto.subtle.timingSafeEqual(a, b);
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
    if (req.method !== 'POST' && !(await isUs(req, env))) return empty(401);
    if (req.method === 'POST' && !(await env.LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') ?? '' })).success) return empty(429);
    const tally = env.TALLY.getByName('all');
    const feedback = env.FEEDBACK.getByName('all');
    if (req.method === 'GET') return Response.json(await (votes ? tally.totals() : feedback.after(Number(searchParams.get('after')) || 0)));

    const text = await req.text();
    let body: unknown = null;
    try {
      if (text.length <= 20_000) body = JSON.parse(text);
    } catch {}
    if (req.method === 'POST' && votes) {
      const sent = readVotes(body);
      if (!sent) return empty(400);
      await tally.count(sent.id, sent.votes);
      return empty(204);
    }
    if (req.method === 'POST') {
      const message = readMessage(body);
      if (!message) return empty(400);
      return empty((await feedback.add(message)) ? 204 : 503);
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
