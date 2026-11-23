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
| `npm run sim:lab` | Balance simulation lab: bots play whole runs; results go to `reports/sim` (local only, not in git) |
| `npm run icons` | Regenerates icon and splash from `scripts/make_icons.py` (Python + Pillow) |

## Project layout
```
App.tsx                     flow: first night auto-starts → summary → shop → night…
src/game/balance.ts         ALL tunable numbers + difficulty presets  ← balance here
src/game/content.ts         types, tags, keyword caption/handle generator, channels  ← content here
src/game/rng.ts             seeded RNG (night seeds, daily event seeds)
src/game/engine.ts          pure game logic (swipe / like / report / follow / save / combos)
src/game/economy.ts         upgrades, feed bias, tag perks, save defaults, new runs
src/game/shop.ts            random morning shop, rerolls, packs, install/uninstall, friends
src/game/apps.ts            apps (jokers, ordered) ← add apps here
src/game/friends.ts         friends (jokers, unordered) ← add friends here
src/ads/                    ad provider interface + mock ad screen (see docs/ADS.md)
src/game/storage.ts         AsyncStorage persistence
src/screens/                Night (feed), Summary, Home (shop)
src/components/             BedroomScene/BedroomStage (intro/outro), SleepEffects, PostCard, Hud, AppsDock/AppsDrawer, Friends, PackModal, SavedTray
docs/GAME_DESIGN.md         rules and design notes
docs/SUBMISSION_GUIDE.md    App Store steps from Windows (EAS)
store/                      metadata, privacy policy, screenshots
```

## Before shipping
Search for `CHANGEME` (bundle ID, privacy URL, contact email, ASC app ID), then follow `docs/SUBMISSION_GUIDE.md`.
