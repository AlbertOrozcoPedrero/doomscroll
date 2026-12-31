/**
 * The songs of the falling tiles (FallingTiles.tsx), as data: every tile is a note of the melody, so you play it. The pets
 * girls' style (each category has its own: songs.ts is fitness's).
 *
 * A song is a row of parts and a part a row of bars of four beats. A bar is written `beat:lane:note`: the beat it lands on,
 * its lane (0 to 3, left to right), the note it plays (MIDI). `&2`: in lane 2 too, with the other thumb. `+3`: long, held
 * for that many beats; `+3>1:2>3:0`: and it slides, being in lane 2 a beat after it starts and in lane 0 at three. Never more
 * than two thumbs at once, two slides never cross, and in the same lane nothing is closer than three quarters of a beat
 * (half a beat after a long one ends; tests check it all). It starts slow, since nobody explains it; each part brings something new. A new song: here, and its
 * music in scripts/tiles-music.ts (then run it).
 */
export interface TilePart {
  /** what it adds, and how the music plays it */
  kind: 'slow' | 'taps' | 'holds' | 'break' | 'doubles' | 'all' | 'end';
  bars: string[];
}
export interface TileSong {
  /** beats a minute */
  bpm: number;
  /** what's on a half beat comes a little later, at two thirds: the bounce of swing */
  swing?: boolean;
  parts: TilePart[];
}

/**
 * Hana's: a slow swing for a room full of cats, C6 Am7 Dm7 G7, a bar each, and one tune of four bars that keeps coming back
 * (five taps a bar: one, two-and three, four). First only its main notes, then all of it, long, with doubles, and in the mix
 * fuller and in a higher key. The higher the note, the further right its lane.
 */
export const TILE_SONGS = {
  hana: {
    bpm: 108,
    swing: true,
    parts: [
      {
        kind: 'slow',
        bars: [
          '0:1:76 2:2:79', '0:3:84 2:2:81', '0:0:74 2:1:77', '0:3:83 2:1:77',
          '0:1:76 2:2:79 3:3:84', '0:3:84 2:2:81 3:0:72', '0:0:74 2:1:77 3:3:81', '0:0:77 1:1:79 2:3:83',
        ],
      },
      {
        kind: 'taps',
        bars: [
          '0:1:76 1:2:79 1.5:1:76 2:2:79 3:3:84', '0:3:84 1:2:81 1.5:1:76 2:2:81 3:0:72', '0:0:74 1:1:77 1.5:0:74 2:1:77 3:3:81', '0:3:83 1:2:79 2:1:77 3:0:74',
          '0:1:76 1:2:79 1.5:1:76 2:2:79 3:3:84', '0:3:84 1:2:81 1.5:1:76 2:2:81 3:0:72', '0:0:74 1:1:77 1.5:0:74 2:1:77 3:3:81', '0:0:77 1:1:79 1.5:2:81 2:3:83',
        ],
      },
      {
        kind: 'holds',
        bars: [
          '0:2:79+1.5>1:1 2:3:84 3:2:79', '0:1:76+1.5>1:2 2:3:84 3:1:76', '0:0:74+1.5>1:1 2:2:77 3:3:81', '0:3:83+3>1:2>2:1>3:0',
          '0:2:79+1.5>1:1 2:3:84 3:2:79', '0:1:76+1.5>1:2 2:3:84 3:1:76', '0:0:74+1.5>1:1 2:3:81+1.5>1:2', '0:1:77+3>1:2>2:1>3:2',
        ],
      },
      {
        // one thumb slides while the other taps, then both slide
        kind: 'break',
        bars: [
          '0:0:72+3.5>2:1>3:0 1:3:79 2:2:76 3:3:79', '0:3:84+3.5>2:2>3:3 1:0:76 2:1:81 3:0:76',
          '0:0:74+3.5>1:1>2:0>3:1 0:3:81+3.5>1:2>2:3>3:2', '0:0:67+2.5>1:1>2:0 0:2:77+2.5>1:3>2:2',
        ],
      },
      {
        kind: 'doubles',
        bars: [
          '0:0:76&3 1:2:79 1.5:1:76 2:2:79 3:3:84', '0:0:84&3 1:2:81 1.5:1:76 2:2:81 3:0:72', '0:0:74&3 1:1:77 1.5:0:74 2:1:77 3:3:81', '0:0:83&3 1:2:79 2:1:77&2',
          '0:0:76&3 1:2:79 1.5:1:76 2:2:79 3:3:84', '0:0:84&3 1:2:81 1.5:1:76 2:2:81 3:0:72', '0:0:74&3 1:1:77 1.5:0:74 2:1:77 3:3:81', '0:0:77&3 1:1:79 1.5:2:81 2:0:83&3',
        ],
      },
      {
        kind: 'all',
        bars: [
          '0:0:76&3 1:2:79 1.5:1:76 2:2:79 2.5:1:76 3:3:84', '0:3:84 0.5:2:81 1:1:76 1.5:2:81 2:3:84 3:0:72', '0:0:74&3 1:1:77 1.5:0:74 2:1:77 2.5:2:79 3:3:81', '0:0:77+2>1:1>2:0 1:3:83 2:2:79 3:3:83',
          '0:0:76&3 1:2:79 1.5:1:76 2:2:79 2.5:1:76 3:3:84', '0:3:84 0.5:2:81 1:1:76 1.5:2:81 2:3:84 3:0:72', '0:0:74+1.5>1:1 0:3:81+1.5>1:2 2:1:77 2.5:2:79 3:3:81', '0:0:77&3 1:1:79 1.5:2:81 2:0:83&3',
        ],
      },
      { kind: 'end', bars: ['0:0:72+3.5>1:1>2:0>3:1 0:3:84+3.5>1:2>2:3>3:2'] },
    ],
  },
} satisfies Record<string, TileSong>;
export type TileSongId = keyof typeof TILE_SONGS;
export const hasTiles = (girl: string): girl is TileSongId => girl in TILE_SONGS;
