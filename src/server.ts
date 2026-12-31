/** Our Cloudflare Worker (server/): it counts the gallery's votes, and takes feedback, the runs played and the game's errors. EXPO_PUBLIC_SERVER_URL: another one, for testing */
export const SERVER_URL = process.env.EXPO_PUBLIC_SERVER_URL ?? 'https://doomscroll.sillytoast.workers.dev';

export const post = (path: '/votes' | '/feedback' | '/runs' | '/errors', body: object): Promise<Response> =>
  fetch(SERVER_URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** A new one for each thing sent; sent again with the same one, it counts once. It says nothing about the phone. */
export const randomId = () => Array.from({ length: 20 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
