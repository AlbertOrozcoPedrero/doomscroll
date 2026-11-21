/**
 * Player preferences that outlive runs (kept apart from the run save).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

/** Opening item / account packs: 1 = swipe carousel with Take buttons, 2 = floating cards you tap and confirm */
export type PackLayout = 'carousel' | 'floating';

interface Prefs {
  packLayout: PackLayout;
  setPackLayout: (l: PackLayout) => void;
}

const KEY = 'doomscroll/prefs/v1';

export const usePrefs = create<Prefs>((set, get) => ({
  packLayout: 'carousel',
  setPackLayout: (packLayout) => {
    set({ packLayout });
    AsyncStorage.setItem(KEY, JSON.stringify({ packLayout: get().packLayout })).catch(() => {});
  },
}));

// load once at start (the default holds until then)
AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    const p = JSON.parse(raw) as Partial<Prefs>;
    if (p.packLayout === 'carousel' || p.packLayout === 'floating') usePrefs.setState({ packLayout: p.packLayout });
  })
  .catch(() => {});
