/** Asks our Worker (server/) for what only we can see. The key: secrets/server-key (local only; server/README.md). */
import fs from 'fs';
import path from 'path';
import { SERVER_URL } from '../../src/server';

const KEY_FILE = path.join(__dirname, '../../secrets/server-key');

export async function ask(method: 'GET' | 'DELETE', where: '/votes' | `/feedback${string}` | `/runs${string}` | `/errors${string}`, body?: object): Promise<unknown> {
  const key = process.env.SERVER_KEY ?? (fs.existsSync(KEY_FILE) ? fs.readFileSync(KEY_FILE, 'utf8').trim() : '');
  if (!key) throw new Error('No key: it goes in secrets/server-key (server/README.md)');
  const res = await fetch(SERVER_URL + where, { method, headers: { Authorization: `Bearer ${key}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (!res.ok) throw new Error(`The server answered ${res.status}${res.status === 401 ? ' (wrong key)' : ''}`);
  return res.status === 204 ? null : res.json();
}
