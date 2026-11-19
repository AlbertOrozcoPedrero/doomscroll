export const colors = {
  bg: '#0b0b12',
  surface: '#16161f',
  surface2: '#20202c',
  border: '#2c2c3a',
  text: '#ffffff',
  textDim: '#a4a4b8',
  accent: '#ff3d7f',
  accent2: '#7c5cff',
  dopamine: '#ffd23f',
  battery: '#3ddc84',
  batteryLow: '#ff5252',
  sleep: '#8ab4ff',
  danger: '#ff5252',
  gold: '#ffcc33',
};

/** Rarity scale used for friends, apps and pack cards: grey C · green U · blue R · gold L. */
export const RARITY = {
  common: { color: '#9aa0b5', letter: 'C', label: 'Common' },
  uncommon: { color: '#3ddc84', letter: 'U', label: 'Uncommon' },
  rare: { color: '#4f8cff', letter: 'R', label: 'Rare' },
  legend: { color: '#ffcc33', letter: 'L', label: 'Legend' },
} as const;
export type RarityName = keyof typeof RARITY;

export const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);
