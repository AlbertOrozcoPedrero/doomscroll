import { CATEGORIES } from './content';
import { CategoryId, SaveData, UpgradeId, Upgrades } from './types';

export const MAX_LEVEL = 10;

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  emoji: string;
  description: (level: number) => string;
  baseCost: number;
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'battery',
    name: 'Bigger Battery',
    emoji: '🔋',
    description: (l) => `Max battery ${batteryMax(l)}%`,
    baseCost: 60,
  },
  {
    id: 'likes',
    name: 'More Likes',
    emoji: '❤️',
    description: (l) => `${likesPerNight(l)} likes per night`,
    baseCost: 80,
  },
  {
    id: 'reports',
    name: 'More Reports',
    emoji: '🚩',
    description: (l) => `${reportsPerNight(l)} reports per night`,
    baseCost: 50,
  },
  {
    id: 'coffee',
    name: 'Late Coffee',
    emoji: '☕',
    description: (l) => (l === 0 ? 'Normal sleepiness' : `−${Math.round((1 - sleepMultiplier(l)) * 100)}% sleepiness gain`),
    baseCost: 100,
  },
  {
    id: 'algorithm',
    name: 'Algorithm Hack',
    emoji: '📈',
    description: (l) => {
      const o = rarityOdds(l);
      return `Rare ${(o.rare * 100).toFixed(0)}% · Viral ${(o.viral * 100).toFixed(1)}%`;
    },
    baseCost: 150,
  },
];

export const batteryMax = (level: number) => 100 + 15 * level;
export const likesPerNight = (level: number) => 5 + 2 * level;
export const reportsPerNight = (level: number) => 3 + level;
export const sleepMultiplier = (level: number) => 1 - 0.08 * level;
export const rarityOdds = (level: number) => ({
  rare: 0.08 + 0.015 * level,
  viral: 0.015 + 0.006 * level,
});

export function upgradeCost(def: UpgradeDef, level: number): number {
  return Math.round(def.baseCost * Math.pow(1.6, level));
}

export function canBuy(save: SaveData, id: UpgradeId): boolean {
  const def = UPGRADES.find((u) => u.id === id)!;
  const level = save.upgrades[id];
  return level < MAX_LEVEL && save.dopamine >= upgradeCost(def, level);
}

export function buyUpgrade(save: SaveData, id: UpgradeId): SaveData {
  if (!canBuy(save, id)) return save;
  const def = UPGRADES.find((u) => u.id === id)!;
  const level = save.upgrades[id];
  const upgrades: Upgrades = { ...save.upgrades, [id]: level + 1 };
  return { ...save, dopamine: save.dopamine - upgradeCost(def, level), upgrades };
}

export function defaultWeights(): Record<CategoryId, number> {
  return Object.fromEntries(CATEGORIES.map((c) => [c.id, 1])) as Record<CategoryId, number>;
}

/** Reported categories drift 15% back toward normal every morning. */
export function recoverWeights(w: Record<CategoryId, number>): Record<CategoryId, number> {
  const out = { ...w };
  (Object.keys(out) as CategoryId[]).forEach((k) => {
    out[k] = Math.min(1, out[k] + (1 - out[k]) * 0.15);
  });
  return out;
}

export function newSave(): SaveData {
  return {
    version: 1,
    day: 1,
    dopamine: 0,
    lifetimeDopamine: 0,
    upgrades: { battery: 0, likes: 0, reports: 0, coffee: 0, algorithm: 0 },
    weights: defaultWeights(),
    stats: {
      nights: 0,
      postsSeen: 0,
      minutesScrolled: 0,
      likes: 0,
      reports: 0,
      fellAsleep: 0,
      phoneDied: 0,
      bestNight: 0,
    },
    tutorialDone: false,
  };
}
