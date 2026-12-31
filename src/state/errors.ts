/**
 * The game's own errors, sent to our Worker (server/) so we can fix them (scripts/errors.ts reads them): what broke, on
 * which screen, the game's build, the phone's model and system, and the id of the run you were playing, to play it again.
 * The phone's scrambled id only goes for the limits of a day. Written on the phone first: an error that closes the game is
 * sent the next time it opens. Only from the real app (TRYING: nothing is sent, unless EXPO_PUBLIC_SERVER_URL says where to).
 *
 * index.ts starts it before the rest of the game loads, so it can't import any of the game: App says where you are (errorsAt).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import app from '../../app.json';
import { post, randomId } from '../server';
import { TRYING } from '../trying';
import { phoneId } from './phone';

const KEY = 'doomscroll/errors/v1';
/** waiting for a connection, and in one go of the game: one that repeats can't fill anything */
const MAX = 10;
/** letters (the Worker's MAX_LONG and MAX_SHORT: server/src/index.ts) */
const LONG = 4000;
const SHORT = 500;
/** how long the game waits for it to be written before it closes */
const WRITE_MS = 1000;

export interface ErrorReport {
  /** random: sent again, it counts once */
  id: string;
  /** the version, and the build's number */
  v: string;
  build?: string;
  phone?: string;
  os?: string;
  screen?: string;
  run?: string;
  /** it closed the game, or showed the error's screen */
  fatal: boolean;
  message: string;
  stack?: string;
  /** the components it was in */
  components?: string;
}

let on = false;
let where: () => { screen?: string; run?: string } = () => ({});
let waiting: ErrorReport[] = [];
const seen = new Set<string>();
const keep = () => AsyncStorage.setItem(KEY, JSON.stringify(waiting)).catch(() => {});

/** Where you are when something breaks */
export const errorsAt = (f: typeof where) => void (where = f);

/** Never throws. It's done once it's written on the phone; it's sent after that */
export async function reportError(error: unknown, { fatal = false, components }: { fatal?: boolean; components?: string } = {}): Promise<void> {
  try {
    if (!on) return;
    const e = error instanceof Error ? error : null;
    const message = (e ? `${e.name}: ${e.message}` : String(error)).slice(0, SHORT);
    const same = `${message}\n${e?.stack}`;
    if (seen.has(same) || seen.size >= MAX) return;
    seen.add(same);
    let at: ReturnType<typeof where> = {};
    try {
      at = where();
    } catch {}
    waiting = [...waiting, {
      id: randomId(),
      v: app.expo.version,
      build: Application.nativeBuildVersion ?? undefined,
      phone: Device.modelName ?? undefined,
      os: [Device.osName, Device.osVersion].filter(Boolean).join(' ') || undefined,
      ...at,
      fatal,
      message,
      stack: e?.stack?.slice(0, LONG),
      components: components?.slice(0, LONG),
    }].slice(-MAX);
    await keep();
    void sendErrors();
  } catch {}
}

let sending = false;
export async function sendErrors(): Promise<void> {
  if (sending) return;
  sending = true;
  try {
    while (waiting.length) {
      const error = waiting[0];
      const res = await post('/errors', { phone: await phoneId(), error });
      // (400: it will never take this one)
      if (!res.ok && res.status !== 400) return;
      waiting = waiting.filter((x) => x !== error);
      await keep();
    }
  } catch {
    // no connection: next time
  } finally {
    sending = false;
  }
}

type Handler = (error: unknown, fatal?: boolean) => void;
interface Globals {
  ErrorUtils?: { getGlobalHandler(): Handler; setGlobalHandler(h: Handler): void };
  HermesInternal?: { enablePromiseRejectionTracker?(o: { allRejections: boolean; onUnhandled(id: number, error: unknown): void }): void };
}

/** Before anything else of the game loads */
export async function watchErrors(yes = !TRYING || !!process.env.EXPO_PUBLIC_SERVER_URL): Promise<void> {
  if (!yes) return;
  on = true;
  const { ErrorUtils: utils, HermesInternal: hermes } = globalThis as Globals;
  const before = utils?.getGlobalHandler();
  utils?.setGlobalHandler((error, fatal) => {
    const written = reportError(error, { fatal: !!fatal });
    // (what it did before: with a fatal one, the game closes)
    const go = () => before?.(error, fatal);
    if (fatal) void Promise.race([written, new Promise((r) => setTimeout(r, WRITE_MS))]).then(go);
    else go();
  });
  // (a promise nobody waits for: without this, nothing tells)
  hermes?.enablePromiseRejectionTracker?.({ allRejections: true, onUnhandled: (_, error) => void reportError(error) });
  try {
    waiting = [...(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as ErrorReport[]), ...waiting].slice(-MAX);
  } catch {}
  void sendErrors();
}
