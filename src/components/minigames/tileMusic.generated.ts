// Made by scripts/tiles-music.ts. Don't edit by hand.
import type { TileSongId } from './tileSongs';
/** each song's music, and the song it was made from (tileLogic.ts tilesKey) */
export const TILE_MUSIC: Record<TileSongId, { key: string; file: number }> = {
  hana: { key: '2520399677', file: require('../../../assets/music/tiles-hana.m4a') },
};
