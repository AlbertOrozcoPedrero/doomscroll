/**
 * Player preferences that outlive runs (kept apart from the run save).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

/** Opening item / account packs: 1 = swipe carousel with Take buttons, 2 = floating cards you tap and confirm */
export type PackLayout = 'carousel' | 'floating';
/** The post's effects: 3 tinted boxes stacked (Seen · Like · Share), or the classic single box with rows */
export type EffectsLayout = 'bento' | 'box';
/** Show the maths (what you actually get, and every step: friends, apps, combos…) or only what the post gives (Balatro) */
export type CalcMode = 'show' | 'hide';

interface PrefValues {
  packLayout: PackLayout;
  effectsLayout: EffectsLayout;
  calcMode: CalcMode;
}
interface Prefs extends PrefValues {
  setPackLayout: (l: PackLayout) => void;
  setEffectsLayout: (l: EffectsLayout) => void;
  setCalcMode: (m: CalcMode) => void;
}

const KEY = 'doomscroll/prefs/v1';
const DEFAULTS: PrefValues = { packLayout: 'carousel', effectsLayout: 'bento', calcMode: 'hide' };

const save = (p: PrefValues) => AsyncStorage.setItem(KEY, JSON.stringify(p)).catch(() => {});
const values = (s: Prefs): PrefValues => ({ packLayout: s.packLayout, effectsLayout: s.effectsLayout, calcMode: s.calcMode });

export const usePrefs = create<Prefs>((set, get) => ({
  ...DEFAULTS,
  setPackLayout: (packLayout) => {
    set({ packLayout });
    save(values(get()));
  },
  setEffectsLayout: (effectsLayout) => {
    set({ effectsLayout });
    save(values(get()));
  },
  setCalcMode: (calcMode) => {
    set({ calcMode });
    save(values(get()));
  },
}));

// load once at start (the defaults hold until then)
AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    const p = JSON.parse(raw) as Partial<PrefValues>;
    const next: Partial<PrefValues> = {};
    if (p.packLayout === 'carousel' || p.packLayout === 'floating') next.packLayout = p.packLayout;
    if (p.effectsLayout === 'bento' || p.effectsLayout === 'box') next.effectsLayout = p.effectsLayout;
    if (p.calcMode === 'show' || p.calcMode === 'hide') next.calcMode = p.calcMode;
    usePrefs.setState(next);
  })
  .catch(() => {});
