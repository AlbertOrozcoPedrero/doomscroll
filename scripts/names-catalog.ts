/**
 * The catalog of everything in the game that has a name, in every language → docs/names.md
 *
 *   npx tsx scripts/names-catalog.ts
 *
 * To change a name: src/game/names.ts (friends, objects, abilities, achievements) or where the thing is defined (the rest),
 * and its Spanish in src/i18n/es/index.ts.
 */
import fs from 'fs';
import path from 'path';
import { collectionEntries } from '../src/game/collection';
import { MINIGAME_MAP } from '../src/game/minigames';
import { plain } from '../src/game/sim/snapshot';
import { ES } from '../src/i18n/es';

const TABS = { friends: 'Friends', objects: 'Objects', upgrades: 'Subscriptions', packs: 'Packs', bosses: 'Bosses', abilities: 'Abilities', achievements: 'Achievements', hands: 'Hits', layers: 'Rarities, filters, hashtags and bad posts' } as const;
const cell = (s: string) => s.replace(/\|/g, '\\|');
const table = (rows: string[][], head: string[]) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.map(cell).join(' | ')} |`).join('\n');
/** (an account keeps its @) */
const es = (name: string) => (name.startsWith('@') ? `@${ES[name.slice(1)] ?? name.slice(1)}` : ES[name] ?? name);

const all = collectionEntries();
const parts = Object.entries(TABS).map(([tab, title]) => {
  const rows = all.filter((e) => e.tab === tab).map((e) => [e.name, es(e.name), plain(e.description), `\`${e.id}\``]);
  return `## ${title} (${rows.length})\n\n${table(rows, ['English', 'Spanish', 'What it does', 'Id'])}`;
});
const games = Object.values(MINIGAME_MAP).map((m) => [m.name, es(m.name), `\`${m.id}\``]);
parts.push(`## Fake ad games (${games.length})\n\n${table(games, ['English', 'Spanish', 'Id'])}`);

const out = path.join(__dirname, '../docs/names.md');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `# Names\n\nMade by \`npx tsx scripts/names-catalog.ts\`: don't edit. The id is internal and never shown.\n\n${parts.join('\n\n')}\n`);
console.log(`${all.length + games.length} names → ${out}`);
