# Doom Scroll 📱🧠

A satirical idle game about the feed you can't put down. Scroll fake posts, like them to score hits, and reach the dopamine target before you run out of likes.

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
| `npm test`, `npm run test:slow`, `npm run e2e`, `npm run fuzz` | The tests: quick, slow, in a browser, and random play |
| `npm run sim:lab` | Balance simulation lab: bots play whole runs; results go to `reports/sim` (local only, not in git) |
| `npm run icons` | Regenerates icon and splash from `scripts/make_icons.py` (Python + Pillow) |

## Project layout
```
App.tsx                     menu → the run (one endless feed) → summary
src/game/balance.ts         ALL tunable numbers  ← balance here
src/game/content.ts         categories, tags, caption/handle generator, channels  ← content here
src/game/deck.ts            the posts of your feed: rarities, filters, hashtags, bad posts
src/game/engine.ts          pure game logic (scroll / like / save, targets, payouts)
src/game/hands.ts           hits: what 5 likes score
src/game/friends.ts         friends and what they do; objects.ts, bosses.ts, abilities.ts: the same for those
src/game/shop.ts            the shop: offers, packs, vouchers
src/game/rng.ts             seeded RNG
src/game/storage.ts         saves (and moving old ones to the current shape)
src/game/sim/, testing/     bots for the balance lab, and the fuzz
src/state/                  the stores the screens read (the run, the target being played, effects)
src/screens/                one file per screen
src/components/             everything the screens are made of
originals/                  full-quality music and pictures; never in the app (CLAUDE.md)
docs/store-launch.md        launch plan: stores, Premium, saves, achievements
store/                      metadata, privacy policy, screenshots
```

## Before shipping
Search for `CHANGEME` (bundle ID, privacy URL, contact email, ASC app ID), then follow `docs/store-launch.md`.
