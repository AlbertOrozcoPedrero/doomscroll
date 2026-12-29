# Doom Scroll

## The girls
Every girl (fitness, pets, any new category) gets everything the other girls have, in **every place that lists all the girls**, not only the feed. A post showing her picture is her post, so she needs: her card in `scripts/post-art.ts`, her pictures in the registry (`--index`, which also writes `src/game/artIds.generated.ts`), **a caption for each of her pictures** in `src/game/girlCaptions.ts` (in picture order, matching the picture, in her voice) **and the same caption in Spanish** in `src/i18n/es/girlCaptions.ts`, her account in `src/game/girls.ts` GIFT_GIRLS, and her face (`scripts/girl-cutouts.ts`, `src/components/GirlFace.tsx`: also her post avatar). The full checklist is in `scripts/post-art-prompt.md`, "Every new girl goes everywhere the girls are listed". If you add a new screen, list or use of the girls, add it to that checklist.

## Pictures and music: keep the originals, ship the light version
Nothing made for the game is lost: the original stays **in the repo**, in `originals/`, and the app gets a light version made from it by a script. The build only takes what the code `require`s, so `originals/` never goes into the app: never `require` anything from it. Never convert by hand, never delete or overwrite an original to save space.
- **Post pictures** (girls, boys, bad posts): save the new file in `assets/posts/<category>/` as it came, then run `npx tsx scripts/shrink-art.ts`. It keeps the full-size file in `assets-originals/` (local only), writes the WebP in `originals/posts/` (commit it) and the AVIF the app shows in `assets/posts/` (commit it), and rebuilds the registry. To go back to WebP: the same script with `--webp`.
- **Music**: the uncompressed WAV goes in `originals/music/<name>.wav`, then `npx tsx scripts/compress-music.ts` writes `assets/music/<name>.m4a`. A song made with code writes both by itself (`scripts/skip-beat-music.ts`); a new rhythm game's song does the same. Never MP3: it starts late, and the beat is off.
- **Skia can't read AVIF** (Android, web): to use a post picture in a Skia effect, take a snapshot of the one on screen (`snapshot` in `src/components/RevealLayer.tsx`, as `ViralFoil.tsx` does), never `useImage`.
- `src/__tests__/originals.test.ts` fails if a picture or a song is missing its original or its light version.

## Texts: every language, every time
**Whenever you create or change a text the player sees, write it in every language of the game in the same change** (`LANGS` in `src/i18n/index.ts`: English and Spanish for now). Never leave a language for later, and never leave an old translation under a text whose meaning changed. A deleted text loses its translations too.
- In the code the text is in English inside `tr('…')` (or `` tr`+${n} saves` ``, never pieces glued together). A text without `tr` is never translated and no test notices, so check it yourself.
- Its translation goes in `src/i18n/<lang>/index.ts`, with the English as the key: changing the English means changing the key and rereading the translation. Captions are in the same folder: `girlCaptions.ts`, `boyCaptions.ts` and `content.ts`, in the same order as the English ones.
- Spanish is from Spain, casual, and uses the names listed at the top of `src/i18n/es/index.ts`. Dopamine / Dopamina and Rush / Subidón always have a capital.
- Spanish is longer: check that it fits where it shows.
- `src/i18n/__tests__/es.test.ts` fails if a wrapped text has no Spanish, or if a translation is left over.
