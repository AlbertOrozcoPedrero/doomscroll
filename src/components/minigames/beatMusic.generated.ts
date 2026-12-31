// Made by scripts/skip-beat-music.ts. Don't edit by hand.
import type { SongId } from './songs';
/** each song's music, and the song it was made from (beatLogic.ts songKey) */
export const BEAT_MUSIC: Record<SongId, { key: string; file: number }> = {
  gym: { key: '3836253852', file: require('../../../assets/music/skip-beat.m4a') },
  freya: { key: '244804050', file: require('../../../assets/music/beat-freya.m4a') },
};
