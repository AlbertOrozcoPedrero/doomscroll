# Doom Scroll 📱🧠

A satirical idle game about the feed you can't put down. Scroll, like and report fake posts to farm dopamine before your phone dies or you fall asleep.

Built with **Expo SDK 58 / React Native / TypeScript**. It targets iOS first and also runs on web and Android.

## Quick start
```bash
npm install
npm run web        # play in the browser
npm start          # Expo dev server (Expo Go / simulator)
```

## Scripts
| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript check |
| `npm run simulate` | Engine sanity tests plus a 30-night balance simulation |
| `npm run icons` | Regenerates icon and splash from `scripts/make_icons.py` (Python + Pillow) |

## Project layout
```
App.tsx                     screen state machine (home → night → summary)
src/game/types.ts           data model
src/game/content.ts         post categories, captions, rewards  ← tweak content here
src/game/engine.ts          pure game logic (view / like / report / tick / end)
src/game/economy.ts         upgrades, costs, save defaults      ← tweak balance here
src/game/storage.ts         AsyncStorage persistence
src/screens/                Home (shop), Night (feed), Summary
src/components/             PostCard, Hud, FloatingRewards
docs/GAME_DESIGN.md         rules and design notes
docs/SUBMISSION_GUIDE.md    App Store steps from Windows (EAS)
store/                      metadata, privacy policy, screenshots
```

## Before shipping
Search for `CHANGEME` (bundle ID, privacy URL, contact email, ASC app ID), then follow `docs/SUBMISSION_GUIDE.md`.
