/**
 * Achievements: win a run as each of the 32 characters. Read from the wins (`meta.wins`, the same as the stars on New
 * run), so they're never out of step, and follow you to another phone with them (state/cloud.ts).
 */
import { Character, PLAYABLE } from './characters';
import { ACHIEVEMENT_NAMES } from './names';

export interface Achievement {
  /** also its id in Game Center, once it's there */
  id: string;
  name: string;
  character: Character;
}
export const ACHIEVEMENTS: Achievement[] = PLAYABLE.map((character) => ({ id: `win.${character.id}`, name: ACHIEVEMENT_NAMES[character.id], character }));
export const hasAchievement = (a: Achievement, wins: Record<string, number>): boolean => !!wins[a.character.id];
