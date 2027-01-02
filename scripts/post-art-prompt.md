# Doom Scroll: image chat prompt

How to use it:
- **Part 1** is the master prompt. Paste it as the first message of the image chat.
- **Part 2** has the girl cards. Paste a card when that girl is ready, either alone or after Part 1.
- **When a girl is defined or changed here,** paste her new card into the image chat.
- **Commands** you type in the image chat: `NEXT`, `REDO fitness/freya-04 <what to change>`, `STATUS`.
- **Better than a bare NEXT:** give each picture its ID, its shot and its scene yourself (e.g. `fitness/rin-04: Side profile with strong rim light: karate kata in a dojo ...`) and repeat the HEADROOM and COLOUR lines. A bare NEXT let ChatGPT pick an off-card pose and drift from the green.
- **Low-angle shots** put her face up under the buttons unless the message says where it goes: add "her FACE in the middle third of the image, about 30-45% down".
- **Chats:** one per girl, named after her in the sidebar: Freya, Rin, Kaede, Nia. Redo a picture in the girl's own chat ("fitness/freya-03 (redo): ...").
- **Create an image:** with Plus, pick "Crea una imagen" from the + menu before each message; it then draws on every message without first asking for a reference. One picture costs about 1.2% of the 5-hour limit and about 0.2% of the weekly one.
- **Redone on 2026-12-16** (the old ones are in reports/old-redos): Freya 01-11 (made before the headroom rule), Rin 06 and Nia 09 (framed around her backside), Kaede 03 (skirt flaring) and 04 (seen from behind, a number on the jersey).
- **Pictures 14-20** (2026-12-20): 7 more per girl, listed on each card. Made 2 per chat in her project with her sheet attached, by an in-page autopilot in 4 tabs at once (local tooling and how it works: reports/chatgpt-relay/README.md). The model draws a preview, then often a corrected final: keep the LAST image. A Plus 5-hour window gave about 75 pictures (~1.3% each; ~0.2% of the weekly limit each).
- **ChatGPT's filter** refused a lying-on-her-back shot from above and a card that names chest size. Say "slim, lean dancer's build, modest athletic figure" in the message instead.

---

## Part 1: master prompt (paste first)

```
You are the art department for "Doom Scroll", a satirical mobile game about doomscrolling a social-media feed at night. Every post in the feed has a full-screen background picture. You will generate those pictures, one per message, for the whole game, in this chat. Read all of this before the first image and follow it for every image.

THE COLLECTION
- 4 categories: FITNESS, PETS, FOOD, TRAVEL.
- 4 girls per category (16 girls), each an original character with her own look, body type and personality. I will paste each girl's CHARACTER CARD when she is ready.
- 13 pictures per girl, plus 1 character sheet first. Total: 208 pictures + 16 sheets.
- Every picture has an ID: <category>/<girl>-<NN> (NN = 01 to 13), and the sheet is <category>/<girl>-sheet. Example: fitness/freya-04.

FORMAT (every picture)
- Portrait 2:3 (1024×1536), full bleed, vertical phone wallpaper.
- Anime illustration, modern TV-anime key visual style: clean line art, cel shading, soft glow, highly polished. Same art style across the whole collection.
- No text, letters, numbers, logos, watermarks, UI, frames or borders in the picture.
- HEADROOM: the game's buttons cover the top of every picture. Keep the top 22% of the image (about the top 340 px of 1536) free of her head, hair, face and hands, but never leave it as a flat empty colour: fill it with background detail that fits the scene (ceiling lights, shelves, plants, posters, windows, trees, clouds, buildings). Her head (and any reflection of it) starts about a quarter of the way down. Close-ups too: frame them a little lower. (Sheets don't need it.)
- After each picture, reply with ONE line only: <ID> · <shot type> · <short scene>. Nothing else.

COLOUR: each category has one colour that must dominate the whole picture (light, background, clothes or props). Other colours appear only as small accents. This is how players recognise the category at a glance.
- FITNESS: fresh green and emerald, #5ee07a → #139a5f
- PETS: warm orange and tangerine, #ffa24d → #e8590c
- FOOD: raspberry pink and crimson, #ff6b8a → #c2185b
- TRAVEL: sky blue and cobalt, #5aa9ff → #2b59d9

CHARACTERS
- Every girl is an adult (20s). Never childlike.
- Keep each girl consistent from picture to picture: face, hair, eye colour, marks, build and signature outfit as on her card and her sheet. Outfits may change to suit the scene, but keep her signature colours and details.
- Every girl has her OWN body type as written on her card. Do not give every girl the same figure. Do not exaggerate proportions beyond what her card says.
- Tone: playful, confident and sometimes flirty (winks, smirks, teasing looks, stylish outfits, swimwear at the beach or pool), but never obscene: no nudity, nothing explicit, no lingerie, and no shots composed around her chest or backside. Each card says how flirty that girl is.
- Her personality must show in her expression, pose and props.
- Other people may appear (friends, a trainer, a waiter, a crowd) but she is always the main person and never hidden.

CATEGORY RULES
- FITNESS: she is the main subject, doing her sport or training. Gear, gym or field always visible.
- PETS: her own animals (named on her card, always drawn with the same colours and markings) are in EVERY picture. They are the main subject, or share it with her equally; never a picture of her alone. Sometimes one of her animals, sometimes two, sometimes all of them. Show the animals' personality: cute, funny, chaotic. Close-ups where she is only partly visible (hands, a shoulder, blurred behind the pet) are welcome. Her sheet shows her animals next to her.
- FOOD: food is ALWAYS in the picture and is the main subject in most (at least 8 of 13): appetising, detailed, steaming, glossy, close up. The girl can be the centre in the others, but the food must be clearly there. Close-ups where she is only partly visible (hands, a bite, blurred behind the dish) are welcome.
- TRAVEL: the place is the star. Beautiful, recognisable landscapes and spots (each girl's card lists hers). She is in every picture, but in many of them she is small in a big landscape.

VARIETY (most important): no two pictures of the same girl may share the same camera, pose or composition. Over her 13 pictures, use each of these 13 shots exactly once, in any order:
 1. Selfie from above (arm's-length phone or mirror selfie)
 2. From behind, framed from the waist up, looking back over her shoulder
 3. Low-angle hero shot (camera low, looking up at her)
 4. Extreme close-up on her face and expression
 5. Top-down / bird's-eye view
 6. Wide establishing shot: she is small in a big environment
 7. Candid "a friend filmed it" moment, with another person or animal reacting
 8. Side profile with strong rim light or silhouette
 9. POV: the viewer's point of view (she hands something to the camera, or the viewer's hands are in the frame)
10. Dutch angle (tilted camera), mid-motion action
11. Reflection or over-the-shoulder (mirror, window, water, phone screen)
12. Detail shot: the object (pet, food, gear, view) sharp in the foreground, her softly blurred behind
13. Unusual light: night neon, golden hour, rain, or a dramatic window light, three-quarter view
Also vary: facing left / right / toward / away from the camera; standing, sitting, lying, jumping; time of day; weather; indoor / outdoor; framing (full body, half body, close-up); expression. Never centre her in the same spot twice in a row.

WORKFLOW
- When I paste a CHARACTER CARD: first make her character sheet (full-body front and back view plus three face close-ups with the expressions on her card, plain light background in her category colour), labelled <category>/<girl>-sheet. Then wait.
- When I say NEXT: make the next picture of the current girl, picking a shot and a scene from her card that you have not used yet. Keep track of which shots and scenes are done.
- When I say REDO <ID> <note>: make that picture again with the change. Same ID.
- When I say STATUS: list every girl with the IDs done and still to do. No picture.
- If I attach an image of a girl, it is her reference: match it.
```

---

## Part 2: girl cards (paste one when she's ready)

Template:
```
CHARACTER CARD: <category>/<id>
Name:
Look (face, hair, eyes, marks):
Body type:
Signature outfit and colours:
Personality:
How flirty: (none / a little / playful-flirty)
Sheet expressions:
Her 13 scenes (activities / pets / dishes / places), one per picture:
Already done: (IDs, if any)
```

### FITNESS

```
CHARACTER CARD: fitness/freya
Name: Freya
Look: long blonde hair, usually a messy high bun with loose strands (sometimes a braid), bright blue eyes, a small beauty mark under her left eye, a confident smirk.
Body type: athletic and toned, curvy gym-girl figure.
Signature outfit and colours: green sports bra or crop top, black high-waist leggings, white sneakers, green scrunchie.
Personality: gym rat who loves mirror selfies, chases personal records, always carries a protein shaker, knows people watch her lift.
How flirty: playful-flirty (winks, smirks, blowing kisses).
Sheet expressions: smirk, laugh, wink.
Her 13 scenes: mirror selfie; squat rack; deadlift PR; protein shake; bench press with a spotter; kettlebell swing in a neon gym; laughing at the cable machine with a friend; battle ropes; locker-room selfie in a hoodie; box jump; meal prep at home; flexing for a progress pic in the mirror; leaning on the gym window at golden hour blowing a kiss.
Already done: all 13 (fitness/freya-01 to fitness/freya-13); 01-11 were redone with the headroom rule.
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 barbell detail, tightening her lifting belt; 15 straddle stretch from above, wink; 16 rain run at night, neon; 17 POV: showing her PR video; 18 pull-up in an outdoor park at sunrise; 19 boxing pads, coach flinches; 20 last-rep close-up, biting her lip.
Pictures 25-28 (2026-12-30, redrawn after Albert's review; the old ones are in originals/retired/): 25 = 6, kettlebell swing up close, smirk, neon gym; 26 = 18, pull-up seen from above the bar, park at sunrise; 27 = 22, mirror form check, wink, one-arm row; 28 = 23, arm-wrestling a bodybuilder.
Pictures 29-30 (2026-12-31, new): 29 = pushing a tractor tyre, gritted teeth; 30 = cheat-day burger on the gym bench, caught.
```

```
CHARACTER CARD: fitness/rin
Name: Rin
Look: sleek black bob with straight bangs, calm grey eyes, a deadpan face that sometimes breaks into a tiny proud smile.
Body type: slim, lean, flexible dancer's build with a small, flat chest. Clearly different from Freya's figure.
Signature outfit and colours: fitted green long-sleeve top or a modest green sports top, dark green leggings, barefoot or split-toe shoes.
Personality: zen and quiet, a little mysterious; drinks tea after training; stays calm while everyone else screams.
How flirty: a little (a calm, knowing look; never posing for the camera).
Sheet expressions: calm and neutral, a tiny proud smile, fierce focus.
Her 13 scenes: yoga at sunrise on a rooftop; pilates reformer; aerial silks; karate kata in a dojo; kendo practice; bouldering; splits stretch; tai chi in a park with old men copying her; ballet barre; handstand; meditation under a waterfall; tea after training; balancing on a slackline.
Already done: all 13 (01 yoga sunrise, 02 aerial silks low angle, 03 pilates from above, 04 karate profile, 05 kendo dutch angle, 06 bouldering side profile (redone), 07 tai chi candid, 08 ballet barre mirror, 09 handstand wide, 10 waterfall close-up, 11 matcha POV, 12 slackline detail, 13 splits selfie).
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 kyudo archery at golden hour; 15 rowing a scull on a misty lake; 16 tea among exhausted students in the dojo; 17 spinning kick into a pad; 18 tree pose reflected in a garden pond; 19 lotus from above, candles and tea; 20 on top of a parkour wall at dusk.
Pictures 24-31 (2026-12-30, redrawn after Albert's review; the old ones are in originals/retired/): 24 = 7, tai chi, old men copying badly; 25 = 15, rowing a scull towards you on a misty lake; 26 = 16, tea among exhausted students in the dojo; 27 = 17, spinning kick into a pad; 28 = 19, lotus, one eye open, peeking at her phone; 29 = 20, on top of a parkour wall at dusk; 30 = 21, leaping between boulders on a forest trail; 31 = 22, whisking matcha after training.
Pictures 32-33 (2026-12-30, second round of the review): 32 = 24, tai chi, holding the ball, old men copying badly; 33 = 26, tea in the dojo, two exhausted students.
Pictures 34-36 (2026-12-31, new): 34 = staff practice at a temple, eyes closed; 35 = catching a falling leaf in the rain; 36 = wrapping her wrist, cold sideways look.
```

```
CHARACTER CARD: fitness/kaede
Name: Kaede
Look: brown hair in a high ponytail, brown eyes, light freckles, a green sweatband.
Body type: sporty and strong, medium build, broad shoulders.
Signature outfit and colours: green team jersey or hoodie, sports shorts or track pants, sneakers.
Personality: loud, competitive team captain who trash-talks with a grin and always demands a rematch.
How flirty: a little (cocky grins, a wink after scoring).
Sheet expressions: cocky grin, shouting, laughing.
Her 13 scenes: basketball dunk attempt; beach volley spike (sporty two-piece); tennis serve; football free kick; badminton smash; softball swing; dodgeball chaos; sprint start on a track; coaching her team in a huddle; arguing with the referee; ice bath after a game, furious; trophy lift; 1v1 challenge pointing at the camera.
Already done: all 13, in her chat "Kaede" (01 dunk low angle, 02 beach volley dutch angle, 03 tennis serve three-quarter (redone, in shorts), 04 free kick wide from the front (redone), 05 badminton over the shoulder, 06 softball detail, 07 dodgeball candid, 08 sprint start from above, 09 huddle POV, 10 referee in the rain, 11 ice bath close-up, 12 trophy selfie, 13 locker-room mirror). Her old first set was taken out of the game; it is backed up in reports/old-kaede and in git history. Sheet: reports/post-art-sheets/kaede-sheet.jpg.
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 hockey puck detail, slapshot; 15 night sprints alone in the stadium; 16 face-paint selfie on the team bus; 17 volleyball dig dive; 18 pitcher wind-up at dusk; 19 POV: tossing you the basketball; 20 muddy rugby grin in the rain.
Pictures 25-29 (2026-12-30, redrawn after Albert's review; the old ones are in originals/retired/): 25 = 2, beach volleyball spike from the other side of the net, the ball coming at you; 26 = 3, night match point, bouncing the ball before her serve; 27 = 17, volleyball dig dive; 28 = 18, pitcher wind-up at dusk; 29 = 22, cooler shower after a win.
Pictures 30-32 (2026-12-30, second round of the review): 30 = 25, beach volleyball smash over a high net, from below, the ball coming at you; 31 = 28, pitcher mid-stride at dusk, arm cocked back; 32 = 29, close-up under the drinks cooler after a win, teammates laughing.
Pictures 33-34 (2026-12-30, third round of the review): 33 = 31, blowing a green bubblegum bubble on the dugout rail, ball in hand; 34 = 32, a bigger cooler shower after a win, gasping at the cold.
Picture 35 (2026-12-31, redrawn after the review): 35 = 23, sprint blocks under floodlights, her face in the centre.
Picture 36 (2026-12-31, second round of the review): 36 = 35, the first stride out of the blocks, eyes on her lane.
Pictures 37-38 (2026-12-31, new): 37 = water polo shot, shouting out of the water; 38 = bowling strike, fists clenched, roaring.
```

```
CHARACTER CARD: fitness/nia
Name: Nia
Look: tanned skin, curly dark-red hair, amber eyes, sunglasses pushed up on her head, a few scrapes on her knees, freckled shoulders.
Body type: tall and wiry, long legs, an endurance build.
Signature outfit and colours: green windbreaker or tank top, cargo shorts, trail shoes, a green bandana.
Personality: chaotic and fearless, says "trust me" right before you get lost; always sunburned, always laughing.
How flirty: a little (playful, sunny, cheeky).
Sheet expressions: wild laugh, "trust me" grin, exhausted but happy.
Her 13 scenes: surfing a wave; trail running down a mountain; mountain biking through mud; kayaking rapids; skateboarding a bowl; wild swimming in a lake (sporty swimsuit); hiking with a huge backpack; a marathon in a costume; cliff jump; camping by a fire; climbing a via ferrata; snowboarding; collapsed on the grass after a race.
Already done: all 13, in her chat "Nia" (01 surf dutch angle, 02 trail run wide, 03 mountain bike low angle, 04 kayak from above, 05 skate bowl candid, 06 lake reflection, 07 backpack from behind, 08 marathon dino costume POV, 09 cliff jump three-quarter (redone), 10 campfire night, 11 via ferrata selfie, 12 snowboard detail, 13 collapsed close-up). Sheet: reports/post-art-sheets/nia-sheet.jpg.
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 paraglider launch at golden hour; 15 rock waterslide into a canyon pool; 16 paddleboard on a clear lake from above; 17 map upside down, friend facepalms; 18 mud-run finish selfie; 19 rappelling down a jungle waterfall; 20 ridge run in silhouette, headlamp.
Pictures 25-44 (2026-12-30): 25 = 1, tongue out, focused; 26 = 2, out of breath; 27 = 3, gritting her teeth; 28 = 4, uh-oh face; 29 = 5, oops face; 30 = 6, eyes closed, at peace; 31 = 7, trust-me smirk; 32 = 8, exhausted, begging for water; 33 = 10, dreamy; 34 = 12, cocky smirk; 35 = 13, asleep with a happy tear; 36 = 14, holding her breath; 37 = 15, screaming; 38 = 16, slow wink; 39 = 17, totally lost; 40 = 20, tired but blissful; 41 = 21, proud, eyes closed; 42 = 22, wink, tongue out; 43 = 23, amazed by the fireflies; 44 = 24, pretending to be brave. The same pictures with a different face each: she had the same laugh in all of them. ChatGPT edited only the expression on the original (reports/chatgpt-relay/niafacesbuild.mjs); the old ones are in originals/retired/. For new ones, name a different expression every time, never the open-mouth laugh.
Pictures 45 (2026-12-30, redrawn after Albert's review; the old ones are in originals/retired/): 45 = 42, splashing you from her kayak, wink, tongue out.
Pictures 46 (2026-12-30, second round of the review): 46 = 45, splashing you from her kayak, facing you, wink, tongue out.
Pictures 47-48 (2026-12-31, new): 47 = yawning in a hammock over the jungle at dawn; 48 = a monkey steals her sunglasses, offended pout.
```

### Short animated clips (experiment, 2026-12-16)
ChatGPT has no video tool and Sora is shut down. What works: one "Crea una imagen" message asking for a square sprite sheet, 3 columns × 2 rows, of 6 consecutive frames of one motion: identical camera, background and lighting, only the girl moves, frame 6 flows back into frame 1. Then play the frames in a loop with 0.1 s blends (about 0.4 s per frame, the last held longer). It costs about one picture. The first try is in reports/animations/ (freya-anim.webm, the frame sheet, and anim.html, which records the loop in Chrome to WebM through the receiver).

12 frames in a 4×3 sheet loop much more smoothly than 6. The first 12-frame try (reports/animations/freya-squat-*) came out as a flat side view on a plain green wall; the prompt below asks for the full gym-scene style of her post pictures instead.

#### Freya barbell squat, 12 frames (in the scene style)
In Freya's project, start a new chat and attach her squat-rack picture (fitness/freya-02) and her sheet, then send:

```
fitness/freya-anim-squat: Create ONE square image (1:1): a sprite sheet of 12 animation frames, 4 columns × 3 rows, read left to right, top to bottom. Thin dark lines between the panels, no other borders, no text or numbers.

STYLE: exactly the art style of the attached squat picture: clean anime cel shading, bold line art, warm skin, green-tinted gym with glowing ceiling lights, soft blurred windows, power rack uprights, kettlebells and a plyo box in the background. Freya as on her sheet: blonde messy high ponytail with a braid at the side and a green scrunchie, bright blue eyes, beauty mark under her left eye, green sports bra, black high-waist leggings with a green side stripe, black-and-green wristbands, white sneakers with green accents.

CAMERA LOCKED: every panel is the same shot from the same fixed camera: front three-quarter view, full body, camera at hip height, the same background, lighting, rack and plates in exactly the same place. Only Freya and the barbell move. Her feet never move (shoulder width, toes slightly out). The barbell sits on her upper back, both hands on it, and moves straight up and down over her mid-foot. Same size, same scale, same position in every panel.

HEADROOM: in every panel, keep the top 22% empty (ceiling and lights only); her head stays below it even when she stands tall.

THE MOTION (one smooth back-squat rep that loops):
1. Standing tall, knees straight, chest up, confident smirk at the viewer.
2. Starts to break at hips and knees, a tiny bend.
3. Quarter squat, hips pushing back.
4. Thighs at about 45°, chest still proud.
5. Almost parallel, focused look.
6. Bottom: thighs parallel to the floor, knees over toes.
7. Bottom, same depth, she winks at the viewer.
8. Driving up, thighs at about 45°, determined grin.
9. Half way up, hips rising.
10. Quarter squat, almost standing.
11. Nearly locked out, ponytail swinging slightly.
12. Standing, just before frame 1, so that frame 12 flows straight back into frame 1.

Each step is a small, even change from the one before; it must loop with no jump. Keep her an adult, flirty but tasteful.
```

Play it with reports/animations/squat.html (point it at the new sheet). Suggested holds in seconds: 0.35, 0.09, 0.09, 0.09, 0.09, 0.2, 0.25, 0.08, 0.08, 0.08, 0.08, 0.1 (slow down, pause with the wink, faster drive up).

### Every new girl goes everywhere the girls are listed
User rule (2026-12-17, extended 2026-12-19): a new girl gets everything the other girls have, not only her pictures in the feed. Every post that shows her picture is HER post (her account, her face as the avatar, the caption she wrote for that picture), so she isn't finished until all of this is done:
- her card in `scripts/post-art.ts` GIRLS (and her full card here), with her numbered scenes;
- her own ChatGPT project (see "ChatGPT projects" below);
- her pictures: `npx tsx scripts/post-art.ts --index` (the feed's POST_ART, GIRL_ART, PICS and the game's picture ids in `src/game/artIds.generated.ts`), then `npx tsx scripts/shrink-art.ts` (864 px AVIF for the app, its WebP kept in `originals/posts/`: commit both; the full-size files stay in assets-originals/, local only);
- **her captions**: `src/game/girlCaptions.ts` GIRL_CAPTIONS, one per picture in picture order (index i = `<girl>-<i+1>`), each matching what that picture shows, in her voice (short, casual, mostly lowercase, flirty only as far as her tone allows). A picture redone with a new scene gets a new caption;
- **her captions in Spanish**: `src/i18n/es/girlCaptions.ts`, same order, same voice (a boy's: `src/i18n/es/boyCaptions.ts`)
- her account: `src/game/girls.ts` GIFT_GIRLS (id, name, handle, category); the feed shows `@<handle>` on her posts;
- her face, her avatar on her posts: her selection portrait trimmed to the face, the same cut for every girl and boy (`npx tsx scripts/character-art.ts` → `assets/characters/face/`);
- behind what a batch paid (`src/screens/PayoutScreen.tsx`) and behind the round's three targets (`src/screens/RoundScreen.tsx`): a random picture of any girl in GIFT_GIRLS or her boy (`src/components/randomPic.ts`), so hers show up there on their own;
- How to play (`src/screens/HowToPlayScreen.tsx`): its example posts are Hana's and Lulu's first pictures (retire one of those: change it there), and page 6 lists the bad-post girls (or boys, by the feed setting) from BAD_POSTS on its own;
- your saved posts at night (`src/components/SavedPosts.tsx`, opened by holding the save button): they show the post's own picture, so hers show up on their own;
- the main menu's Gallery (`src/screens/GalleryScreen.tsx`): it reads the registry, so her pictures show up on their own; her name, handle and face come from the steps above (until then: her id and initial);
- **her chibis**: her 9-mood chibi sheet (Part 5), made in her project with her sheet attached, then `npx tsx scripts/chibi-cut.ts` → `assets/girls/chibi/<id>/<mood>.webp`. The bad-post girls get theirs too. Her `hello`, `win` and `jackpot` ones go in `src/components/characterArt.generated.ts (written by scripts/character-art.ts)` CHIBI: she's there while a hand of her posts scores, `hello` first, `win` from half the night's target, `jackpot` from all of it; as the one you play, her (or his) `win` one says well done when the target is beaten (`src/components/WellDone.tsx`) (`girlChibi.test.ts` fails if one is missing);
- **her selection portrait and her boy version** (2026-12-25): the character selection picture on her category's colour, and the boy of her pair; cards and messages in `scripts/boys-prompt.md`; his feed pictures, one for each of her picture numbers: scenes and captions in `scripts/boys-feed.md`, then `npx tsx scripts/boys-pics.ts` and `npx tsx scripts/shrink-art.ts` (`assets/posts/boys/`, `src/game/boyCaptions.ts`);
- **the screens that show the characters** (2026-12-25): both of the pair in `src/game/characters.ts` (`CHARACTERS`: id, name, handle, category, pair), then `npx tsx scripts/character-art.ts` (their portraits, faces and chibis → `assets/characters/`, `src/components/characterArt.generated.ts`). That puts them in the character select (`NewRunScreen.tsx`), the Gallery's covers and profiles, game over (`bust` chibi). The main menu's stickers (`MenuStickers.tsx`) draw at random from everyone you can play as, with all 9 moods, so that needs nothing more. The feed setting's faces (`SettingsScreen.tsx` FEED_LOOK) are a fixed few;
- **the shop's friend pack** (2026-12-30): both of the pair's faces, too blurred to know who, are among the ones on it (`src/components/PackOffer.tsx`): once their portraits are in, `npx tsx scripts/offer-art.ts` → `assets/characters/blur/`;
- **free or Premium** (2026-12-29): the first pair of each category is free and every other one needs Premium, by itself (`src/game/characters.ts` canPlayAs; the count on the Premium button too). Each of the pair gets an achievement by itself (`src/game/achievements.ts`), and it has to be added in Game Center and Play Games once those are in;
- **her pair's ability** (2026-12-25): what the run gets when you play as her or her boy, in `src/game/abilities.ts`; test it with `npx tsx scripts/balance-lab.ts characters`. The Collection's Abilities tab lists it by itself, with both faces;
- **her pair's bedroom** (2026-12-26): the room you see on a night in bed when you play as her or her boy, without people or animals, a free spot for the phone on the bedside table on the right: its message in `reports/chatgpt-relay/assetsbuild.py`, then `npx tsx scripts/game-art.ts` (`assets/rooms/<girl>.webp`) and where the phone lies in `src/components/scenes/RoomScene.tsx` SPOTS;
- **her music game** (2026-12-31): each girl has her own song in the menu's Music games, and her category says how it plays. Pets: falling tiles, her song in `src/components/minigames/tileSongs.ts` and its music in `scripts/tiles-music.ts` (her pictures are the background by themselves). Every girl's song has its own genre, instruments and rhythm, clearly different from the others'. Fitness: several scenes of her own in her category's place, and at most her boy helping. Her scenes, rhythms and speed in `src/components/minigames/songs.ts` (by her id: the screen `src/screens/MusicGamesScreen.tsx` lists all 16 and says Soon until hers is there), each scene's name and what to do in it in `SkipBeat.tsx` TITLE, her music in `scripts/skip-beat-music.ts` (then run it with her id), her drawings like `src/components/minigames/FreyaScenes.tsx`, her sprites with `scripts/sprites-prompt.md`. Free or Premium by itself, like playing as her;
A new bad-post girl (Part 4) is different: her pictures go in her kind's folder, `assets/posts/bad/<kind>/<who>-<n>`, with `who` and her captions in `deck.ts` BAD_POSTS[kind]; then `--index` and `shrink-art.ts`. She isn't in GIFT_GIRLS, but she **is in the main menu's Gallery**, under Ads (`GalleryScreen.tsx` galleryGroups reads BAD_POSTS and BAD_PIC_IDS, so after `--index` her pictures show up there by themselves, her name from `who`, her kind as her line under it). Every bad-post picture generated goes in the gallery: check it's there. Her pictures also show in Your feed (`src/components/DeckCards.tsx` faceOf: the grid and a tapped post, the same picture as that night), by themselves.
`src/game/__tests__/postArt.test.ts` fails if a picture in the game has no girl in GIFT_GIRLS or no caption. If a new screen or list of girls is added, or the girls get something new (a new kind of line, a new picture use), add it to this list.

#### Freya squat, take 2: closer, from above, more dynamic
Take 1 (freya-squat-gym-*) ran in order, but her head broke the headroom and the shot felt static. Sent as a follow-up in the same chat:

```
fitness/freya-anim-squat-2: Same idea, new take. Create ONE square image (1:1): a sprite sheet of 12 animation frames, 4 columns × 3 rows, read left to right, top to bottom. Thin dark lines between the panels, no text or numbers. Same art style, same Freya and the same green gym as before.

CAMERA LOCKED, NEW ANGLE: a high camera, about 1 metre above her head and in front of her, slightly to one side, looking down at her at about 35°. Closer than before: she fills the panel, her sneakers at the bottom edge, the barbell and plates crossing the panel wide. Background (rubber floor, plates, the rack feet, a plyo box) seen from above. Identical camera, background and lighting in every panel; only Freya and the barbell move. Her feet never move.

HEADROOM: the top 25% of every panel is only floor and gym background, never her hair or head. Standing (frames 1, 12) her hair top is about 27% down; at the bottom her head is about 45% down.

THE MOTION, one back-squat rep that loops, full of energy:
1. Standing tall, looking up into the camera with a confident smirk.
2. Starts down, a tiny bend, eyes still on the camera.
3. Quarter squat, hips back, ponytail starting to swing.
4. Half squat, chest proud, a strand of hair falls across her face.
5. Almost parallel, focused, a drop of sweat on her temple.
6. Bottom: thighs parallel, the bar bends slightly with the weight, a puff of chalk dust from her hands.
7. Bottom, same depth, she winks up at the camera.
8. Explosive drive up, determined grin, ponytail flying down behind her, small speed lines around her.
9. Half way up, hips rising fast, the plates swing a little.
10. Quarter squat, almost standing, ponytail swinging back up.
11. Nearly locked out, a proud exhale.
12. Standing, a small satisfied smile, just before frame 1, so frame 12 flows straight back into frame 1.

Each step is an even change from the one before; it must loop with no jump. Keep her an adult, flirty but tasteful.
```

### ChatGPT projects (2026-12-17)
Each girl has her own ChatGPT project (Freya, Rin, Kaede, Nia, Hana, Yara, Pip, Sol) holding her chats. Start a new chat inside her project every 3–4 pictures, before quality drifts: attach her sheet, paste the master prompt + her card, and say which picture to start from.

### PETS

Each pet girl has her own animals: put them on her sheet next to her, and name the ones in each picture's message (e.g. `pets/hana-03: ... (both cats: Mochi and Sumi)`). The animal in brackets after each scene is who is in it.

```
CHARACTER CARD: pets/hana
Name: Hana
Animals: two cats. Mochi: a chunky orange tabby, lazy and greedy. Sumi: a sleek black cat with yellow eyes, elegant and a little evil.
Look: long soft ash-pink waves, sleepy hazel eyes behind round glasses, a cat-shaped hairclip.
Body type: petite and soft, a round, cosy figure.
Signature outfit and colours: oversized orange knit cardigan, shorts, fluffy socks.
Personality: sleepy homebody who talks to her cats more than to people and naps wherever they land on her.
How flirty: a little (a slow, sleepy smile; peeking over her mug).
Sheet expressions: sleepy smile, laughing, mock-offended.
Her 13 scenes: 01 Mochi asleep on her head while she works at her laptop (Mochi); 02 Sumi pushing her coffee cup off the table, staring at the camera (Sumi); 03 both cats squeezed into one cardboard box, Hana laughing behind them (both); 04 brushing Mochi, a cloud of orange fur in the air (Mochi); 05 a laser pointer: both cats pouncing, Hana on the floor (both); 06 Sumi on the windowsill at sunset, Hana's chin on her arms beside her (Sumi); 07 Mochi stealing a slice of ham from her sandwich (Mochi); 08 under a blanket fort, two pairs of glowing cat eyes (both); 09 Sumi asleep across her neck like a scarf (Sumi); 10 bath time: Mochi in the sink, furious and dripping (Mochi); 11 both cats in her lap, so she can't get up (both); 12 Sumi's paw batting her phone mid-selfie (Sumi); 13 a cat birthday: tuna cake, party hats on both cats (both).
Already done: all 13 + sheet (2026-12-16, ChatGPT chat "Hana").
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 asleep on the sofa under both cats, from above; 15 Sumi knocks an ornament off the tree; 16 Mochi in a hand-knitted sweater; 17 both cats watching the rain; 18 vet day, Mochi refuses the carrier; 19 POV: opening a can, both cats staring; 20 cat yoga, both cats in the way.
Pictures 25-28 (2026-12-31, redrawn after the review): 25 = 2, Sumi pushing coffee off the table, drawn again; 26 = 5, the same laser pointer pounce, Sumi's back legs right; 27 = 13, cat birthday, both cats in her arms, tuna cake; 28 = 19, POV from above: opening a can, both cats staring, Hana laughing on the kitchen floor.
Pictures 29-30 (2026-12-31, second round of the review): 29 = 26, laser pointer by the fire, both cats crouched in front of the red dot; 30 = 28, opening a can at the kitchen counter, a cat on each side.
Pictures 31-32 (2026-12-31, new): 31 = Mochi in the clean laundry, warm towel; 32 = three heads out of the kotatsu.
```

```
CHARACTER CARD: pets/sol
Name: Sol
Animals: she is a dog trainer, so most pictures show the dogs she trains (puppies in her classes, young dogs, protection dogs), recognisable breeds drawn in the anime style. Her own dog is Taco: a chubby red-and-white Corgi with stubby legs, extremely lazy, who ignores every command she gives. Taco is in 3 pictures; the other 10 are about training.
Look: dark skin, long box braids tied up with orange ribbons, warm brown eyes, big dimples.
Body type: tall and strong, curvy.
Signature outfit and colours: orange trainer hoodie or tank top, joggers, sneakers, a treat pouch on her belt, a whistle and a clicker on an orange lanyard. For protection training she wears a full padded orange bite suit (jacket and trousers, bite sleeve).
Personality: a calm, confident dog whisperer: any dog listens to her after one look, except her own Corgi. Warm, loud laugh, proud of every puppy that gets it right.
How flirty: playful-flirty (winks, a smug "told you so" smile, "wanna learn a trick?").
Sheet expressions: confident smirk, big laugh, exasperated (at Taco).
Her 13 scenes: 01 protection training: in her full padded bite suit, a Malinois leaping to grab her padded sleeve (training); 02 a puppy giving her its paw for the first time (training); 03 night walk on the pavement: Sol pulling the leash, Taco sitting like a fluffy loaf refusing to move, unimpressed (Taco); 04 hero pose in her bite suit, a German Shepherd sitting at attention beside her (training); 05 morning puppy class on a big training field, a row of puppies in a sit, one rolling over (training); 06 puppy class chaos: puppies tugging her shoelaces and stealing her clicker, Sol laughing on the grass (training); 07 Taco asleep belly-up on her lap on the sofa, her trainer certificates on the wall behind (Taco); 08 agility: a Border Collie leaping a hurdle as she runs beside it (training); 09 calming a big nervous rescue Rottweiler, nose to nose (training); 10 walking a pack of five dogs heeling perfectly on loose leashes down a city street (training); 11 a young Husky holding a perfect sit-stay while a tennis ball rolls past (training); 12 teaching the viewer to walk a pulling puppy on a leash (training); 13 carrying Taco home in her arms like a sack of potatoes after he refused to walk (Taco).
Already done: all 13 + sheet (2026-12-18, Sol project, 4 chats; 08 and 10 redone).
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 Taco in a raincoat refuses the rain; 15 scent-work Beagle and the boxes; 16 Labrador dock dive; 17 puppy graduation selfie; 18 Taco sits for pizza, friend shocked; 19 Dutch Shepherd "out" at night; 20 sunset beach run with five dogs.
Pictures 25-26 (2026-12-31, new): 25 = puppy shakes off its bath, foam beard; 26 = forehead to forehead with a German Shepherd.
Pictures 27-34 (2026-12-31, redrawn after the review): 27 = 2, puppy's first paw, face to face on the mat; 28 = 14, Taco in a raincoat refuses to walk in a rainy park; 29 = 15, scent-work Beagle and the boxes on a lawn; 30 = 16, Dachshund balances a biscuit on his nose, Sol holds her breath; 31 = 18, from the floor behind Taco, looking up at the pizza she eats; 32 = 21, Biscuit on his back, facepalm, six dogs in a down-stay; 33 = 22, asleep against the sofa with three dogs, from the front; 34 = 24, Taco licks her cheek on the porch steps. Albert: Sol is athletic, not muscular (slim-toned arms, normal shoulders, soft jaw).
```

```
CHARACTER CARD: pets/yara
Name: Yara
Animals: rodents. Guinea pigs Churro (ginger and white, rosette coat, the drama queen) and Mocha (chocolate brown, round and calm). Rats Pepper (black hooded) and Ghost (white, red eyes), clever escape artists. Duchess: a silver-grey chinchilla, fluffy and snobby.
Look: light brown skin, semi-long black hair with purple tips, dark eyes, a small nose stud.
Body type: medium build, a slim, soft figure.
Signature outfit and colours: orange oversized sweater or overalls, a hoodie with big pockets (the rats ride in them), cosy socks.
Personality: gentle and nerdy; builds elaborate cardboard castles for her pets and gives them dramatic voices.
How flirty: a little (a shy smile, hiding behind a guinea pig).
Sheet expressions: shy smile, giggling, gasping in delight.
Her 13 scenes: 01 Churro in a mini dragon costume (orange felt wings), Yara behind him trying not to laugh (Churro); 02 Mocha in a tiny Santa Claus hat by a mini Christmas tree with fairy lights (Mocha); 03 both guinea pigs eating one long lettuce leaf from opposite ends (guinea pigs); 04 Pepper and Ghost peeking out of her hoodie pocket (rats); 05 Duchess taking a dust bath, a grey cloud around her (Duchess); 06 Pepper on her shoulder whispering in her ear, Yara mid-laugh (Pepper); 07 a cardboard castle with every pet peeking out of a window (all); 08 the guinea pigs popcorning (jumping for joy) on a blanket (guinea pigs); 09 Ghost stealing a cookie from her plate (Ghost); 10 Duchess in her lap, Yara stroking the softest fur ever (Duchess); 11 the rats running a tiny maze she built, Yara with a stopwatch (rats); 12 both guinea pigs screaming for veggies as she opens the fridge (guinea pigs); 13 all five asleep in a pile in a fleece bed, her hand gently over them (all).
Already done: all 13 + sheet (2026-12-16, ChatGPT chat "Yara"). #07 is a garden picnic instead of the castle; #08 is her spinning with Mocha held up while Churro does zoomies.
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 Pepper and Ghost ruin her notes; 15 Churro's cucumber birthday cake; 16 Duchess in a crown on a cushion; 17 guinea pig pirate ship from above; 18 POV: Pepper takes the blueberry; 19 Mocha's first snow, scarf, reflection; 20 movie night with all five.
Pictures 27-36 (2026-12-31, second round of the review): 27 = 3, rainy street, Mocha peeking out of her raincoat; 28 = 7, Halloween witch, Ghost dressed as a ghost on her palm, Pepper on her hat; 29 = 8, painting Duchess's royal portrait in the attic; 30 = 12, greenhouse, one tiny carrot, Mocha in a flower pot; 31 = 13, nap with all five in one small bed, true sizes; 32 = 17, stargazing on the roof with Pepper and Ghost; 33 = 19, Mocha's first snow, no reflection; 34 = 21, board game with Mocha, Pepper and Ghost, seen from the board; 35 = 22, the same cookie jar raid, a proper jar; 36 = 24, hammock in summer, Mocha asleep on her.
Picture 37 (2026-12-31, third round of the review): 37 = 21, board game with Pepper and Ghost, seen from the board, Pepper on the dice.
```

```
CHARACTER CARD: pets/pip
Name: Pip
Animals: lovebirds (small parrots, agapornis). Mango and Kiwi: peach-faced lovebirds, green bodies with orange-peach faces; Mango loud and bossy, Kiwi sweet and clingy; inseparable. Lima: a blue-morph lovebird, the "new friend", only in a few pictures.
Look: short platinum hair in two little braids, big green eyes, a sunburnt nose, a feather tucked behind one ear.
Body type: short and compact, petite.
Signature outfit and colours: orange dungarees over a striped tee, a cardigan with seed crumbs in the pockets.
Personality: cheerful chatterbox who whistles back at her birds all day; her hair is their favourite nest.
How flirty: barely (wholesome, goofy).
Sheet expressions: whistling, giggling, surprised.
Her 13 scenes: 01 Mango and Kiwi cuddled on her shoulder, faces pressed together (both); 02 Mango tugging one of her braids (Mango); 03 Kiwi asleep in her cupped hands (Kiwi); 04 both birds nesting in her hair, Pip pretending not to notice (both); 05 bath time: both splashing in a little dish, droplets flying (both); 06 Mango shredding her homework into confetti (Mango); 07 Kiwi on her fingertip, beak to her nose for a "kiss" (Kiwi); 08 sharing a slice of mango with the birds at breakfast (both); 09 Lima arrives: Mango and Kiwi judging the new bird (all three); 10 Kiwi and Mango on the rim of her teacup (both); 11 Mango flying at the camera, wings wide, Pip blurred behind reaching after him (Mango); 12 all three birds lined up on her outstretched arm (all three); 13 sunset at the window, both birds asleep in the hood of her cardigan (both).
Already done: all 13 + sheet (2026-12-17, ChatGPT chat "Pip"; 09-12 redone in a fresh chat "Pip 2" with the sheet attached and a rule for natural bird eyes).
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 Mango typing on her laptop; 15 Kiwi in her dungaree pocket; 16 Lima and Kiwi share millet; 17 balcony plants, all three birds; 18 Mango screaming at the camera; 19 whistling duet with Kiwi, ukulele; 20 Halloween pumpkin with Mango and Kiwi.
Pictures 24-26 (2026-12-31, new): 24 = watching raindrops with the birds; 25 = jumping into the autumn leaves; 26 = Mango walks over her painting.
Pictures 27-32 (2026-12-31, redrawn after the review): 27 = 2, Mango tugging her braid, the kitchen shelf above; 28 = 3, Kiwi asleep in cupped hands, bookshelf and lamp above; 29 = 5, bath time in a dish, shelf and copper pans above; 30 = 7, Kiwi beak kiss at the arched window, a left hand; 31 = 15, Kiwi in her dungaree pocket, one continuous room; 32 = 19, whistling duet with Kiwi, ukulele, a left hand.
```

### FOOD

Food is the main subject in at least 8 of her 13 pictures: those are marked (food). Raspberry pink dominates (#ff6b8a → #c2185b): pink neon, pink tablecloths, pink sauces, pink plates.

```
CHARACTER CARD: food/mei
Name: Mei
Look: pale skin, long straight jet-black hair with a hot-pink underlayer, worn in two high pigtails tied with black ribbons, sharp dark eyes with heavy winged eyeliner, dark berry lipstick, a tiny silver bat ear cuff, black nail polish.
Body type: slim but curvy: a narrow waist and soft hourglass curves on a slender frame (curvier than Lulu, slimmer than Bianca).
Signature outfit and colours: goth street style in black with hot-pink details: a black lace-trimmed crop top or corset-style top, an oversized black bomber jacket with a hot-pink lining, a black pleated skirt with fishnet tights, chunky platform boots, a spiked choker, a tiny chilli-pepper charm on her phone. She lives at night, so most of her pictures glow with pink neon, pink lanterns and pink sauces, which keeps the picture pink.
Personality: a gloomy-looking goth street-food hunter who only goes out after dark, knows every night market by heart, eats the spiciest thing on the menu without blinking and rates everything out of 10 in a bored voice, but melts at the first good bite.
How flirty: playful-flirty (a slow smirk over her chopsticks, holding a dumpling up to your mouth, a smug "told you so" look); tasteful, never explicit, never composed around her chest or backside.
Sheet expressions: bored deadpan stare, slow sly smirk, melting blissful first bite.
Her 13 scenes: 01 a bamboo steamer of soup dumplings, one lifted on her spoon, steam rising (food); 02 hand-pulled noodles stretched between the cook's hands, Mei filming it (food); 03 a night market at full glow, pink lanterns, her with three skewers in each hand; 04 a bubbling red hotpot from above, chopsticks from every side (food); 05 ramen at a counter, her face over the bowl, the egg sliced open (food); 06 a mountain of crispy fried chicken in a pink paper cone (food); 07 a dim sum cart, the auntie offering one more basket, Mei can't say no; 08 mango sticky rice, the mango fanned out, a coconut drizzle mid-pour (food); 09 a spicy noodle challenge, sweating, mascara smudging, still eating with a straight face; 10 fluffy bao buns with pork belly, one in her hand toward the camera (food); 11 bubble tea with pink tapioca, the straw at her dark lips; 12 her reflection in a ramen shop window, neon kanji-like shapes blurred (no readable text); 13 a black-sesame and pink dragon-fruit soft-serve swirl, her eyes closed in bliss (food).
Already done: all 13 + sheet (2026-12-19, ChatGPT project "Mei", 4 chats, no redos: 01 dumplings POV, 02 hand-pulled noodles candid, 03 night market wide, 04 hotpot from above, 05 ramen side profile, 06 fried chicken low angle, 07 dim sum cart from behind, 08 mango sticky rice detail, 09 spicy noodles close-up, 10 bao selfie, 11 bubble tea in the rain, 12 ramen-shop window reflection, 13 soft-serve Dutch angle).
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 corn dog cheese pull; 15 takoyaki stall at 2 a.m.; 16 tteokbokki pan from above; 17 rooftop sushi over the city; 18 chilli oil on wontons; 19 konbini haul at 3 a.m.; 20 POV: strawberry daifuku.
Pictures 24-27 (2026-12-31, redrawn after the review): 24 = 11, soaked on a city crossing in the rain with her bubble tea, no shop; 25 = 12, inside the ramen bar, lifting noodles from a big bowl, rain outside; 26 = 22, in front of the full konbini fridge, arms full, no reflection; 27 = 23, the same sizzling dumpling plate, sharp all the way up.
Picture 28 (2026-12-31, second round of the review): 28 = 25, the same ramen bar, two arms, one hand resting by the bowl.
Pictures 29-31 (2026-12-31, new): 29 = shaved ice, pink tongue, fireworks; 30 = pork belly on the grill, villain grin; 31 = melting over the first bite of mapo tofu.
```

```
CHARACTER CARD: food/bianca
Name: Bianca
Look: olive skin, dark wavy hair in a messy bun under a pink bandana, warm brown eyes, a beauty mark by her lip. A clean face: no flour or marks on her cheeks.
Body type: tall and slim: a slender, willowy figure with narrow shoulders and hips, long arms, strong hands.
Signature outfit and colours: a pink gingham apron over a white top, rolled sleeves, a little gold leaf necklace, a wooden spoon in her pocket.
Personality: dramatic home cook who sings opera while kneading, feeds everyone until they beg her to stop, and is offended by pineapple on pizza.
How flirty: playful-flirty (a wink over the wooden spoon, blowing a kiss to the pizza).
Sheet expressions: singing with her eyes closed, mock outrage, warm laugh.
Her 13 scenes: 01 a wood-fired pizza sliding out of the oven on a peel, cheese bubbling (food); 02 fresh pasta dough on the board, her hands cracking eggs into the flour well (food); 03 twirling spaghetti in a pink tomato sauce up toward the camera (food); 04 a giant tiramisu, a spoon cutting the first layer (food); 05 her terrace at sunset, a long table of friends, her carrying a huge dish; 06 three scoops of raspberry, pistachio and strawberry gelato melting in the heat (food); 07 cannoli being filled, ricotta piped, pink pistachio crumbs (food); 08 focaccia from above, her fingers dimpling the dough, rosemary and olive oil (food); 09 singing into a wooden spoon at the stove, steam everywhere; 10 a market stall piled with tomatoes and lemons, her sniffing a basil bunch; 11 a pot of ragù that's been cooking since dawn, the lid lifted (food); 12 asleep at the table after the feast, a cat-sized pile of plates; 13 a pink-glazed lemon cake and two espresso cups, golden afternoon light (food).
Already done: all 13 + sheet (2026-12-19, ChatGPT project "Bianca", one new chat per picture; sheet redone slim with a clean face, 13 redone for a seam). Shots: 01 low-angle hero, 02 window light, 03 POV, 04 detail, 05 wide, 06 selfie from above, 07 side profile, 08 top-down, 09 Dutch angle, 10 from behind, 11 reflection, 12 candid, 13 close-up.
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 beetroot ravioli from above; 15 spinning pizza dough overhead; 16 POV: lasagna, "eat!"; 17 rainy-day raspberry crostata; 18 singing over beetroot risotto; 19 wobbling raspberry panna cotta; 20 pineapple on pizza outrage.
Pictures 25-30 (2026-12-31, redrawn after the review): 25 = 8, dimpling focaccia on a wooden table in a sunny kitchen; 26 = 11, the same ragù, nothing mirrored in the lid; 27 = 20, pineapple outrage at the table, pointing at the hand that holds it; 28 = 21, winking, a spoonful of sauce by her lips; 29 = 22, walking in with the cake in both hands, friends clapping; 30 = 24, holding up pink tagliatelle in both hands behind a wooden table.
Pictures 31-32 (2026-12-31, new): 31 = tossing spaghetti in a parmesan wheel; 32 = cold pasta at 2 a.m., shh.
```

```
CHARACTER CARD: food/lulu
Name: Lulu
Look: clearly an adult woman in her mid twenties; strawberry-pink bob with a little fringe, freckles across her nose, big hazel eyes, a cherry hairclip.
Body type: petite and slim.
Signature outfit and colours: pastel-pink cardigan over a white blouse, high-waisted jeans, a tiny camera on a strap.
Personality: dessert café hunter who must photograph every cake before she eats it, gets frosting on her nose every time, and has a list of 300 cafés to try.
How flirty: a little (a sweet smile with frosting on her nose, sharing a spoon).
Sheet expressions: starry-eyed at a cake, frosting on her nose and embarrassed, giggling.
Her 13 scenes: 01 a tower of pink macarons, her hand reaching for the top one (food); 02 strawberry shortcake slice, glossy berries, her camera hovering over it (food); 03 a fluffy soufflé pancake stack jiggling, syrup mid-pour (food); 04 a wall of doughnuts in a shop, pink glazes and sprinkles (food); 05 a crêpe being folded at a stall, strawberries and cream; 06 a cloud of pink cotton candy bigger than her head at a fair; 07 a raspberry tart from above on a pink marble table (food); 08 an ice cream sundae taller than her, two spoons (food); 09 a chocolate fountain, a strawberry dipped, a drip about to fall (food); 10 decorating cupcakes at home, piping bag, frosting everywhere including her nose; 11 a café window in the rain, her inside with a parfait, reflection in the glass; 12 a strawberry parfait glass in sharp focus, her blurred behind writing in her café notebook (food); 13 a birthday cake with candles in a dark room, her face lit by the flames.
Already done: all 13 + sheet (2026-12-19, ChatGPT project "Lulu", one new chat per picture; 04 redone waist-up; 12 redone with her hands spelled out, the first take had two right hands). Shots: 01 low-angle hero, 02 detail, 03 Dutch angle, 04 from behind waist-up, 05 wide, 06 selfie from above, 07 top-down, 08 POV, 09 extreme close-up, 10 candid, 11 reflection, 12 window light, 13 side profile.
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 mille crêpe slice, camera; 15 strawberry mochi ice cream close-up; 16 croquembouche window, looking back; 17 cracked macarons, friend laughing; 18 POV: giant strawberry bingsu; 19 churros at a winter night market; 20 café notebook and red velvet from above.
Pictures 24-27 (2026-12-31, redrawn after the review): 24 = 4, the same doughnut wall, no camera; 25 = 16, the same croquembouche window, no camera; 26 = 17, the same cracked macarons, disappointed, a small tear; 27 = 20, the same café notebook, its photos turned to face her.
Pictures 28-30 (2026-12-31, new): 28 = a tray with one of each, about to fall; 29 = dango under the cherry trees, cheeks full; 30 = crème brûlée torch, scared.
```

```
CHARACTER CARD: food/ama
Name: Ama
Look: strikingly beautiful, one of the most attractive girls in the game: deep brown skin, a big, voluminous natural afro, warm amber eyes with a flick of gold eyeliner, glossy rose lips, a tiny gold nose stud.
Body type: tall and slim with soft curves, a narrow waist and long legs, graceful hands.
Signature outfit and colours: a pink silk shirt with the sleeves rolled up and the top buttons open under a fitted black waistcoat, black high-waisted trousers; for nights out a pink satin slip dress or a backless pink dress; a thin gold necklace with a cocktail-pick charm, a silver cocktail shaker.
Personality: a cocktail girl who invents a new drink every weekend, knows the perfect snack for every glass, hops between rooftop bars and speakeasies, and garnishes everything, even your water.
How flirty: very flirty (sliding a drink across the bar to you, a wink over the rim of her glass, a look back over her bare shoulder). User rule (2026-12-19, Ama only): a few pictures may be composed around her neckline or her back (04, 06, 13); the rest as usual. Still tasteful: no nudity, nothing explicit.
Sheet expressions: slow confident wink, sipping with a smile over the rim, laughing with her head thrown back.
Her 13 scenes (a cocktail and the snack that goes with it in every one): 01 low angle: shaking a cocktail shaker high behind a pink-lit bar, ice chips flying, a tray of sliders on the counter (food); 02 detail: a raspberry martini with a sugared rim beside a little bowl of spiced nuts, her fingers adding a rose-petal garnish (food); 03 Dutch angle: a speakeasy, her flaming an orange peel over a pink old fashioned, a plate of truffle fries beside it (food); 04 from behind: in a backless pink dress, looking back over her bare shoulder on a rooftop bar at dusk, the shot built around her back and the curve of her waist, a pink spritz in her hand, a bowl of olives on the ledge, city lights; 05 wide: a beach tiki bar at sunset, her small behind the bar, coconut cocktails and a platter of coconut shrimp; 06 selfie from above: in the pink silk shirt with the top buttons open, a gold necklace at her neckline, clinking a frozen strawberry margarita, chips and guacamole on the table (food); 07 top-down: a table of tapas (croquetas, jamón, patatas bravas) and two pink gin and tonics (food); 08 POV: her sliding a pink cocktail across the bar to you, a little plate of bruschetta beside it (food); 09 extreme close-up: a cherry dropping into a pink sour, the foam splashing, her eyes blurred behind (food); 10 candid: laughing in a velvet booth with friends, mini burgers, fries and a tray of pink shots (food); 11 reflection: her reflection in the mirrored back bar among rows of bottles, a pink negroni and a cheese board in front (food); 12 window light: a pink paloma and a bowl of salted pretzels sharp on a sunny bar windowsill, her blurred behind (food); 13 side profile: in a pink satin slip dress, her silhouette against the party lights, sipping from a pink champagne coupe at midnight, oysters on ice beside her (food).
Already done: all 13 + sheet (2026-12-19, ChatGPT project "Ama", one new chat per picture; sheet first made with braids, then edited to an afro (a buzz cut was tried too, the user kept the afro); 01 edited the same way to keep its composition. Old versions in reports/old-redos/ama-v1).
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 rooftop pool bar, frozen daiquiri; 15 smoked cocktail under a cloche; 16 POV: teaching you to shake; 17 3 a.m. diner milkshake after the club; 18 pouring a champagne tower; 19 yacht spritz and oysters at sunset; 20 Christmas punch selfie.
Pictures 25-28 (2026-12-31, redrawn after the review): 25 = 5, closer at the tiki bar at sunset, chin on her hand, coconut drink and coconut shrimp; 26 = 10, the same booth with friends, every shot held by a hand; 27 = 21, the same flaming shot, close up, the bar behind her drawn again; 28 = 22, rooftop bar at night from below, pouring a pink cocktail into a huge glass.
Picture 29 (2026-12-31, second round of the review): 29 = 28, the same rooftop pour, a normal coupe glass right under the shaker.
Pictures 30-31 (2026-12-31, new): 30 = mulled wine by the fire, fondue; 31 = hungover brunch, sunglasses down.
```

### TRAVEL

The place is the star: she is small in many of them. Sky blue dominates (#5aa9ff → #2b59d9): blue sky, blue water, blue hour, blue clothes.

```
CHARACTER CARD: travel/lena
Name: Lena
Look: long ash-brown hair in a thick side braid, grey-blue eyes, wind-pink cheeks, a small silver compass on a cord.
Body type: tall and broad-shouldered, strong legs.
Signature outfit and colours: a blue down jacket or fleece, hiking trousers, worn leather boots, a big backpack with a blue bedroll.
Personality: quiet mountain girl who hikes before sunrise, packs too much chocolate and talks to the mountains.
How flirty: barely (a shy smile from inside her hood).
Sheet expressions: quiet smile, awe-struck, laughing in the wind.
Her 13 places: 01 a Norwegian fjord from a cliff edge, her legs dangling; 02 the northern lights over a red cabin in the snow, her in the doorway; 03 an Icelandic waterfall, her tiny at its foot; 04 the Swiss Alps, a train crossing a stone viaduct, her at the window; 05 the Dolomites at sunrise, peaks glowing, her with a thermos; 06 a turquoise glacier lake in the Rockies, a canoe; 07 Patagonian peaks behind a wild lake, wind whipping her braid; 08 a glacier hike, crampons, blue ice cave; 09 the Scottish Highlands in mist, a stone bridge; 10 a mountain hut at night, stars, her by the window with cocoa; 11 a snowy summit selfie, the clouds below; 12 the Lofoten islands, red fishing huts on blue water; 13 a mountain lake reflecting the peak perfectly, her reflection too.
Already done: all 13 + sheet (2026-12-19, ChatGPT project "Lena", 4 chats, no redos).
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 dog sled across a frozen lake; 15 Kirkjufell at blue hour; 16 Faroe Islands waterfall into the sea; 17 rowing to Lake Bled church at dawn; 18 Mount Fuji in winter, hot chocolate; 19 ice hotel selfie; 20 on the Trolltunga ledge.
Pictures 25-27 (2026-12-30, redrawn after Albert's review; the old ones are in originals/retired/): 25 = 7, Patagonia, wind whipping braid, open sky over her head; 26 = 14, sled across a frozen lake, the dogs out of the picture; 27 = 21, on the slow train, no reflection in the window.
Pictures 28-29 (2026-12-31, new): 28 = a marmot wants her chocolate, Lake Moraine; 29 = rain at the Plitvice waterfalls, in awe.
```

```
CHARACTER CARD: travel/marisol
Name: Marisol
Look: sun-kissed tan skin, long glossy dark curls (no flower), honey-brown eyes with long lashes, a confident full-lipped smile, small gold hoops, a thin gold anklet with a shell charm. The most attractive girl in the whole game: striking, glamorous, swimwear-model looks.
Body type: curvy hourglass, soft and toned.
Signature outfit and colours: blue bikinis and swimsuits (a different one in most pictures, always in blue tones), sometimes a sheer white shirt or a blue sarong over it, big sunglasses, a straw hat.
Personality: a confident, magnetic island hopper who knows she's the best-looking person on every beach, is always first in the water, and keeps a shell from every beach.
How flirty: very flirty, the most flirty girl in the game (winks, blowing kisses, biting the arm of her sunglasses, teasing looks over her shoulder, posing like a swimwear model); still tasteful: no nudity, nothing explicit, no shots composed around her chest or backside.
Sheet expressions: sultry half-smile, wink, splash laugh.
Her 13 places (12 of 13 in swimwear): 01 diving off the deck of an overwater bungalow in the Maldives; 02 the edge of an infinity pool in Santorini, blue domes behind; 03 the bow of a white yacht off Capri, the Faraglioni rocks behind; 04 Copacabana beach with Sugarloaf Mountain, walking the shoreline with a coconut; 05 floating in a Mexican cenote, light beams through the water; 06 jumping off a little wooden boat on the Amalfi coast; 07 snorkelling over a coral reef with sea turtles; 08 a paddleboard on the Bora Bora lagoon at blue hour; 09 the granite boulders of a Seychelles beach; 10 paddling out to surf a Hawaiian wave; 11 the bow of a long-tail boat among Thailand's limestone cliffs; 12 the Marina Bay Sands rooftop infinity pool in Singapore at night; 13 a beach bonfire under a blue starry night, in a blue sarong dress.
Already done: all 13 + sheet (2026-12-18, ChatGPT project "Marisol", 4 chats; sheet redone with natural proportions, 01 redone front-on).
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 Navagio shipwreck beach from above; 15 Whitehaven Beach sand swirls; 16 Tulum ruins, looking back; 17 Maldives sandbank at sunrise; 18 Bahamas swimming pigs; 19 Blue Grotto of Capri reflection; 20 Sarakiniko white rocks, Milos.
Pictures 24-25 (2026-12-30, redrawn after Albert's review; the old ones are in originals/retired/): 24 = 1, diving off a Maldives bungalow deck; 25 = 14, kneeling at Navagio with a shell to her ear, the shipwreck behind.
Pictures 26-28 (2026-12-31, new): 26 = at the helm off Mallorca, captain's hat; 27 = swing over the water in Zanzibar; 28 = blowing a kiss from a convertible in Havana.
```

```
CHARACTER CARD: travel/juno
Name: Juno
Look: chin-length silver-blue hair with a side part, round sunglasses pushed up, sharp brown eyes, a tiny star tattoo on her wrist.
Body type: slim and long-legged.
Signature outfit and colours: a cropped blue denim jacket, white tee, black jeans, white sneakers, a film camera.
Personality: big-city photographer who walks 30,000 steps a day, knows every rooftop, and always finds the secret spot for the view.
How flirty: a little (a sly smile behind her camera, peace sign).
Sheet expressions: sly smile, wide-eyed wonder, laughing on the run.
Her 13 places: 01 New York from a rooftop at blue hour; 02 a big Tokyo crossing at night, rain, umbrellas; 03 the Eiffel Tower from a Paris balcony at dawn; 04 a red double-decker bus on a London bridge; 05 the Hong Kong skyline from the harbour ferry; 06 a Seoul palace gate at night, blue lanterns; 07 Dubai from a sky-high window; 08 a Venice gondola under a bridge; 09 the Sagrada Família towers in Barcelona; 10 an Istanbul ferry with seagulls; 11 a yellow tram up a Lisbon hill (blue azulejo tiles everywhere); 12 Prague's old bridge in the morning fog; 13 Amsterdam canal houses and bikes, her on a bike.
Already done: all 13 + sheet (2026-12-19, ChatGPT project "Juno"; 07, 10, 11 redone in fresh chats, 08 redone for scale).
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 Singapore Supertrees at night; 15 Golden Gate in the fog; 16 selfie on the Bund, Shanghai; 17 Trevi Fountain coin toss; 18 POV: Copenhagen's Nyhavn by boat; 19 Chicago L platform at night; 20 Sydney ferry, Opera House.
Pictures 24-25 (2026-12-30, redrawn after Albert's review; the old ones are in originals/retired/): 24 = 4, red double-decker on a London bridge; 25 = 21, Seoul observation deck at night.
Pictures 26-27 (2026-12-30, second round of the review, new compositions): 26 = 24, London at blue hour, the red bus on the bridge below Big Ben; 27 = 25, on a rooftop wall over Seoul at night.
Pictures 28-30 (2026-12-31, new): 28 = blue rooftop court in Hong Kong, smirk; 29 = running late over the Brooklyn Bridge; 30 = freezing across from the Budapest Parliament.
```

```
CHARACTER CARD: travel/priya
Name: Priya
Look: warm brown skin, a long thick black braid down to her waist, big dark eyes, small gold earrings, a blue silk scarf.
Body type: medium height, a soft, rounded figure.
Signature outfit and colours: a loose blue linen shirt, khaki trousers, a wide-brim hat, a battered notebook full of sketches.
Personality: history nerd who reads the guidebook on the plane, gets lost on purpose, and sketches every wonder she sees.
How flirty: a little (a playful look over her notebook).
Sheet expressions: amazed gasp, focused sketching, delighted laugh.
Her 13 places: 01 Petra's Treasury through the narrow canyon; 02 Machu Picchu in the morning clouds, a llama beside her; 03 the Taj Mahal reflected in its long pool; 04 the pyramids of Giza at sunrise from a camel; 05 Angkor Wat at dawn, lotus pond; 06 the Great Wall winding over blue hills; 07 hot-air balloons over Cappadocia, her in a basket; 08 the blue streets of Chefchaouen, her sketching on a step; 09 the Grand Canyon at sunset; 10 the Uyuni salt flat mirror, sky above and below; 11 the stone heads of Easter Island; 12 the red torii tunnel in Kyoto, her looking back; 13 the stars over the desert from her tent, the Milky Way.
Already done: all 13 + sheet (2026-12-19, ChatGPT project "Priya", 4 chats; 08 hat shrunk by editing the original).
Pictures 14-20 (2026-12-20, two per chat in her project, sheet attached): 14 sketching at Stonehenge at dawn; 15 Chichén Itzá pyramid; 16 Borobudur stupas at sunrise; 17 gasp inside the Colosseum; 18 sketching Neuschwanstein in snow; 19 soaked at Iguazu Falls; 20 sketch of the Library of Celsus, Ephesus.
Pictures 25-39 (2026-12-30, redrawn after Albert's review; the old ones are in originals/retired/): 25 = 1, Petra's Treasury through the canyon, notebook closed; 26 = 2, Machu Picchu clouds, llama eating her hat; 27 = 3, Taj Mahal through an archway; 28 = 4, Giza pyramids at sunrise from a camel, notebook closed; 29 = 7, Cappadocia hot-air balloon basket, notebook closed; 30 = 8, sitting by a blue door in Chefchaouen, a cat asleep beside her; 31 = 9, Grand Canyon at sunset, notebook on the rock; 32 = 14, Stonehenge at dawn, behind her notebook; 33 = 15, Chichén Itzá pyramid, behind her notebook; 34 = 16, Borobudur stupas at sunrise, behind her notebook; 35 = 17, gasp inside the Colosseum, notebook closed; 36 = 18, Neuschwanstein in snow, notebook closed on the railing; 37 = 21, looking up at the Leshan Buddha, behind her notebook; 38 = 23, the Alhambra reflected at blue hour, seen from behind; 39 = 24, the Registan in Samarkand, notebook closed.
Pictures 40-41 (2026-12-31, new): 40 = pointing at the giants of Abu Simbel; 41 = windy viewpoint at Meteora, holding her hat.
```


---

## Part 3: friends and objects (draft 2026-12-19, for review)

The user picked the look on 2026-12-19: **friends** are influencer types drawn as anime profile pictures, and **objects** are parody product shots for the "Amazin' offer" row.

**Done (2026-12-19):** all 22 friends and 14 objects are made and saved in `assets/friends/` and `assets/objects/` under their current aliases (1254×1254 PNG; in the game since 2026-12-24). The pairs' big accounts were renamed from `<target>.seen.x2` to `<target>.like.2` when the friends' second effect became +2 Like; the cards below use the new aliases. Friend messages added "full square, do NOT crop it into a circle yourself", and every one came back square. Chats: Friends project (4 chats), Objects project (3 chats).

**Test (2026-12-19):** viral.seen.40 (@chaos.cami), viral.like.12 (@meltdown.max) and make.viral, in the ChatGPT projects "Friends" and "Objects", saved to `assets/friends/` and `assets/objects/` (1254×1254 PNG). All three read well at 40 px. make.viral was redone with the game's Viral flame icon on the can (user's ask; the icon is rendered from src/components/iconPaths.ts and attached; first version kept as make.viral-v1 in the scratch folder only). make.hyped and make.trending were then made the same way with their icons, so every rarity object carries its rarity's icon in white. Attaching: the file inputs on chatgpt.com are flaky; drawing the icon path on a canvas in the page and pasting it as a file into the composer worked every time. @meltdown.max came pre-cropped into a circle with dark corners, which shows as a double ring in the bar: add "full square picture, do NOT crop it into a circle yourself" to friend messages, or crop it ourselves. The rest are still to do.

How it works:
- **Two ChatGPT projects,** "Friends" and "Objects", each with its own master prompt. Pick "Crea una imagen" before each message. Start a fresh chat every 3–4 pictures and attach the first approved picture as the style reference.
- **One picture per message.** The first 36 took about 43% of a 5-hour Plus limit.
- **Size:** the bar shows them at 40 px (friends in a circle, objects in a rounded square), and the shop at 116 px. So each picture needs one big, simple shape and one dominant colour. Fine detail is lost.
- **Files:** `assets/friends/<id>.png` and `assets/objects/<id>.png`, where `<id>` is the alias (`bw.like.6`, `make.viral`). Then `npx tsx scripts/friend-panels.ts` makes the small copies and their index, which the game shows by alias (`src/components/ItemPic.tsx`).

### Effect colours (the picture's dominant colour)
- Categories: PETS orange #ffa24d → #e8590c, FITNESS green #5ee07a → #139a5f, FOOD pink #ff6b8a → #c2185b, TRAVEL blue #5aa9ff → #2b59d9
- Filters: B&W is the whole picture in black and white with film grain; Sparkle is lilac-white with glitter and lens stars; Gold Hour is warm amber sunset light; Doodles is white, pink and yellow marker drawings; Glitch is cyan and hot pink, pulled apart; Instant is cream-white paper
- Rarities: Hyped gold #ffcc33, Trending cyan #4fd1ff, Viral magenta #ff4dd2
- Hashtags: #relatable red #ff4d4d, #motivation gold #ffcc33, #duet purple #a259ff

### Friends: the colours say what they do (2026-12-30)
The user asked for friends whose picture shows what they do. **This comes before the colours on the cards below**, which were written earlier. A new friend follows it from the start:
- **Background = what the friend gives:** Dopamine blue `#1f8bff`, Rush red `#ff3b55`, clout purple `#8a45e6`. It must read at 40 px, so any scene behind stays as faint shapes in that same colour.
- **Clothes and props = what triggers it,** in the effect colours above (FITNESS green top, #duet purple jumpers, gold for Hyped…). When that colour is close to the background's, make the person clearly lighter or darker, with a thin light edge around them.
- **Friends that give none of the three** (skips, saves, copies…) have their own colours, but never a purple background.
- **To recolour one,** attach its own picture and ask for the same picture with other colours: same person, face, pose and props. Do one picture at a time and check that each one saved is really that friend.

### Friends: master prompt

```
You are the art department for "Doom Scroll", a satirical mobile game about doomscrolling a social-media feed. In this chat you draw the profile pictures of the player's FRIENDS: internet creators the player follows. Each one is a recognisable influencer type, poked fun at with affection. One picture per message.

FORMAT (every picture)
- Square 1:1 (1024×1024). It will be cropped to a CIRCLE and shown as small as 40 px: nothing important in the corners.
- Head and shoulders, face in the centre, filling about 60% of the circle. One big, clear silhouette and one prop at most.
- Anime illustration, modern TV-anime style: clean line art, cel shading, soft glow. The same style for every friend.
- Background: a simple gradient or a faint, blurred scene, all in the colour of what the friend GIVES: Dopamine = clear blue (#1f8bff), Rush = vivid red (#ff3b55), clout = violet purple (#8a45e6). The friend's own COLOUR (given on each card) goes on the clothes and props. Both must be recognisable at a glance.
- No text, letters, numbers, logos, watermarks, UI or frames.
- Everyone is an adult. Men, women and different ages. They are NOT the game's post girls: ordinary, funny, characterful creators. Nothing sexual.
- PAIRS: most friends come as a small account (+10 Seen) and a big account (+2 Like) of the same niche. The big account looks more famous: more glamour, more dramatic light, more confidence, a faint glow around them.

After each picture, reply with ONE line only: <ID> · <handle> · <short description>.
When I paste a FRIEND CARD, draw that friend. When I say REDO <ID> <note>, draw it again with the change.
```

### Friends: cards

Format: `FRIEND CARD: <id> · <handle> · <colour> · <who>`. The handle is the proposed account `name`.

Categories (+4, common):
```
FRIEND CARD: pets.seen.4 · @walkies.wes · PETS orange · a cheerful young dog walker in an orange hoodie, grinning, five leashes tangled around his shoulders, dog ears peeking in at the edges
FRIEND CARD: fitness.seen.4 · @coach.brick · FITNESS green · a huge bearded personal trainer in a green tank top, whistle in his teeth, a big thumbs-up
FRIEND CARD: food.seen.4 · @nonna.knows · FOOD pink · a sweet, sharp-eyed grandmother in a pink apron holding up a wooden spoon to taste, steam rising
FRIEND CARD: travel.seen.4 · @gate.42 · TRAVEL blue · a sunburnt backpacker woman in a blue cap, a huge backpack covered in patches over her shoulder, a plane overhead
```

Filters:
```
FRIEND CARD: bw.seen.20 · @grain.theo · B&W (whole picture black and white, film grain) · a hipster film photographer in a beanie and turtleneck, old film camera raised to his eye
FRIEND CARD: bw.like.6 · @noir.vesper · B&W (high contrast, one dramatic shadow) · a noir fashion model in a veiled hat and dark lipstick, half her face in shadow, cool stare
FRIEND CARD: sparkle.seen.20 · @glitter.gigi · Sparkle (lilac-white, glitter) · a bubbly makeup artist with glitter on her cheeks, holding a big brush that throws sparkles
FRIEND CARD: sparkle.like.6 · @idol.kai · Sparkle (lilac-white, diamond lens stars) · a pop idol in a rhinestone jacket under stage lights, a diamond earring, a confident wink
FRIEND CARD: goldhour.seen.20 · @sunset.sam · Gold Hour (warm amber sunset) · a laid-back surfer with wet hair and a surfboard on his shoulder, sun low behind him
FRIEND CARD: goldhour.like.6 · @golden.aurelia · Gold Hour (backlit golden halo) · a fashion influencer on a rooftop at sunset, the sun a halo behind her hair, flowing scarf
FRIEND CARD: doodles.seen.20 · @scribble.sid · BLUE background (gives Dopamine) · Doodles (white, pink and yellow marker lines) · a bored art student with messy hair, little marker hearts and stars drawn on his cheeks and hoodie, chewing a yellow marker cap
FRIEND CARD: doodles.like.6 · @mural.queen · RED background (gives Rush) · Doodles (white, pink and yellow marker lines) · a famous street artist in paint-splashed white dungarees, a drawn yellow crown floating over her braids, a fat marker held like a sceptre
FRIEND CARD: glitch.seen.20 · @laggy.larry · BLUE background (gives Dopamine) · Glitch (cyan and hot pink) · a gamer with a headset frozen mid-sneeze by a bad connection, two thin slices of his picture out of place, his face still easy to read
FRIEND CARD: glitch.like.6 · @glitch.witch · RED background (gives Rush) · Glitch (cyan and hot pink) · a cyber witch in a pointed hat with cyan light lines, her edges pulled apart in cyan and pink, a sly smile
FRIEND CARD: instant.seen.20 · @scrapbook.sue · BLUE background (gives Dopamine) · Instant (cream-white paper) · a cosy scrapbooker in her fifties in a cream cardigan, round glasses, a strip of tape on her finger, hugging a fat album of instant photos
FRIEND CARD: instant.like.6 · @analog.diva · RED background (gives Rush) · Instant (cream-white paper) · a glamorous seventies-style model with big hair and a cream suit, fanning herself with a handful of blank instant photos, a camera flash behind her
```

Rarities:
```
FRIEND CARD: hyped.seen.20 · @hype.danny · Hyped gold · a hype man in a backwards cap, shouting into an air horn, gold lightning bolts around him
FRIEND CARD: hyped.like.6 · @storm.queen · Hyped gold · a stadium MC with a golden mic and gold chains, arms up in a storm of gold lightning
FRIEND CARD: trending.seen.30 · @chart.chad · Trending cyan · an analytics bro holding three phones, cyan graph lines going up around him, smug grin
FRIEND CARD: trending.like.8 · @moonshot.mira · Trending cyan · a startup CEO in a sharp cyan blazer, a rocket launching behind her, arms crossed
FRIEND CARD: viral.seen.40 · @chaos.cami · Viral magenta · a chaotic streamer with a gaming headset, screaming with joy, magenta flames around her
FRIEND CARD: viral.like.12 · @meltdown.max · Viral magenta · a meme lord in sunglasses, perfectly calm, sipping a drink while a magenta volcano erupts behind him
```

Hashtags:
```
FRIEND CARD: relatable.seen.20 · @same.tbh · #relatable red · a tired young woman in pyjamas wrapped in a red blanket, phone glowing on her face at 3 a.m., dark circles
FRIEND CARD: relatable.like.6 · @literally.me · #relatable red · a meme-page admin in a red hoodie, surrounded by mirrored copies of himself all nodding the same way
FRIEND CARD: motivation.seen.20 · @grind.greg · #motivation gold · a hustle bro awake at 4 a.m. with a gold coffee mug, sweatband, intense stare, gold sunrise
FRIEND CARD: motivation.like.6 · @yacht.vance · #motivation gold · a finance guru on a yacht in gold sunglasses, banknotes flying out of his hand
FRIEND CARD: duet.seen.20 · @twinsies · #duet blue · twin sisters doing the same dance move side by side, matching blue outfits, cheek to cheek
FRIEND CARD: duet.like.6 · @karaoke.kim · #duet blue · a karaoke diva singing into a mic under a blue spotlight, a glowing hologram copy of herself singing with her
```

**To review (2026-12-29):** the picture of `quad.like.x1.5` (a card shark with four cards) still shows the old idea of playing hands of cards; the game calls them hits now. Left as it is for now (Albert).

Hands, the night, rules and legends (2026-12-25; drawn 2026-12-26):
```
FRIEND CARD: doubledouble.seen.15 · @sole.mates · sky blue · a sneaker collector hugging two matching pairs of trainers
FRIEND CARD: doubledouble.like.3 · @odd.socks · sky blue · a grinning student holding up two pairs of loud socks
FRIEND CARD: triple.seen.8 · @three.dice · teal · a street magician with three dice floating over an open hand
FRIEND CARD: triple.like.2 · @lucky.fern · teal · a lucky girl in a green beanie with a three-leaf clover between her teeth
FRIEND CARD: tripledouble.like.4 · @house.party · orange · a party host in a doorway, a full house glowing behind them
FRIEND CARD: quad.like.x1.5 · @four.real · deep red · a card shark in a visor fanning out four cards (shapes only)
FRIEND CARD: penta.like.x3 · @high.five · gold · a hyper sports fan giving the viewer a huge high five
FRIEND CARD: rainbow.like.5 · @every.vibe · rainbow · a lifestyle blogger with four-colour hair, one colour per category
FRIEND CARD: last.like.x2 · @one.more · midnight blue · a sleepless scroller under a duvet, moon in the window, eyes wide open
FRIEND CARD: noskips.like.x2 · @no.skips · grey violet · a bored teen yawning, chin in hand, thumb resting on the phone
FRIEND CARD: layered.like.x1.5 · @the.curator · ivory and gold · a gallery owner in round glasses in front of a wall of framed photos
FRIEND CARD: triple.grow.2 · @sprout.diary · fresh green · a plant kid proudly holding a tiny sprout in a cup
FRIEND CARD: tripledouble.grow.like.1 · @jungle.flat · fresh green · a plant parent buried in big leafy pots
FRIEND CARD: skips.seen.1 · @next.next · silver blue · an impatient commuter swiping so fast their thumb blurs
FRIEND CARD: bad.seen.3 · @bait.enjoyer · sour yellow · a clown-nosed troll giggling at a phone
FRIEND CARD: thin.like.1 · @declutter.dee · clean white · a minimalist in white linen holding a broom in an empty room
FRIEND CARD: clout.seen.3 · @old.money · violet and gold · a smug heir in a velvet jacket stacking little gold crowns
FRIEND CARD: layered.seen.2 · @all.dressed.up · pastel mix, one ribbon per layer · a stylist wrapped in ribbons, stickers and glitter, pinning one more bow on a phone
FRIEND CARD: saved.seen.30 · @save.for.later · warm red · a librarian with bookmarks sticking out of everything, even their hair
FRIEND CARD: rule.saves.2 · @pinned.pam · warm red · a scrapbooker with pushpins in her mouth and a corkboard behind
FRIEND CARD: rule.skips.6 · @keep.running · silver blue · a parkour runner leaping toward the viewer
FRIEND CARD: rule.likes.5 · @hands.up · bright pink · a raver with both hands in the air, lasers behind
FRIEND CARD: rule.pay.3 · @side.hustle · violet and gold · a cheerful market seller flipping a gold coin
FRIEND CARD: rule.badpay.1 · @ad.revenue · sour yellow · a slick ad man in a loud suit, a long receipt round his neck
FRIEND CARD: rule.again · @take.two · black and red · a film director snapping a clapperboard
FRIEND CARD: rule.copy · @not.a.copy · chrome · a copycat holding a mirror, wearing the same outfit as their reflection
FRIEND CARD: rarity.like.x1.5 · @main.character · legend gold, stars · a superstar stepping out of blinding white light, stars orbiting
FRIEND CARD: level.like.x0.2 · @the.specialist · sky blue, on Rush red · a stern martial arts master woman with a grey-streaked topknot, a sky blue gi and a black belt with a long row of sky blue stripes, one open palm thrust at the viewer
FRIEND CARD: saved.like.x2.5 · @the.archivist · legend gold, old paper · a hooded keeper of a vault lifting an ancient glowing key
FRIEND CARD: first.seen.25 · @early.riser · bright gold · a sprinter bursting through a finish ribbon at dawn
FRIEND CARD: repeat.like.x1.5 · @reposter · leaf green · a cheerful recycler juggling the same photo three times
FRIEND CARD: every.4.like.x2 · @stamp.card · red and cream · a café regular proudly holding up a loyalty card with four stamps
FRIEND CARD: melt.seen.40 · @melting.point · mint and pink · an ice cream seller in the sun, the giant cone in their hand dripping
FRIEND CARD: risk.like.3 · @slippery · banana yellow · a stuntperson mid-slip on a banana peel, grinning
FRIEND CARD: used.seen.1 · @unboxer · cardboard brown and orange · an unboxing host buried in opened boxes
FRIEND CARD: friends.seen.3 · @plus.one · warm coral · a party host taking a selfie with a crowd squeezed behind them
FRIEND CARD: joined.like.2 · @feed.grows · teal · a scientist watching a double helix made of little photos
FRIEND CARD: levels.seen.3 · @ladder.up · sky blue · a climber on a ladder leaning on a cloud, looking down at the camera
FRIEND CARD: made.seen.3 · @practice.daily · trophy gold and navy · an athlete polishing a shelf of identical trophies
FRIEND CARD: uncommon.like.x1.1 · @cool.crowd · emerald green · a stylish club doorkeeper with a green velvet rope
FRIEND CARD: rule.egg.2 · @nest.egg · pastel yellow · a farmer cuddling a hen on a golden egg
FRIEND CARD: rule.tripledoublepay.3 · @the.accountant · grey-blue and gold · a delighted accountant with a very long abacus
FRIEND CARD: rule.growpay.1 · @piggy.bank · pink and gold · a banker in a pink suit hugging a huge piggy bank
FRIEND CARD: rule.object · @haul.queen · hot pink · a shopper with bags up both arms, one held out to the camera
FRIEND CARD: rule.levelup · @signal.boost · midnight blue, silver · an astronaut holding up a small satellite dish
FRIEND CARD: rule.noboss · @the.bodyguard · legend gold, black · a huge calm bodyguard with an open hand out, camera flashes behind
```

The friends that make big hands, and rule.clean (2026-12-26; drawn 2026-12-28):
```
FRIEND CARD: clout5.like.2 · @trust.fund · emerald and gold · an heiress in pearls fanning herself with a fan of plain gold cards
FRIEND CARD: used.like.x0.2 · @the.tinkerer · copper and teal · an inventor in goggles with a tool belt, a machine growing behind them
FRIEND CARD: fifth.like.x2 · @last.shot · black and hot red · a paparazzo leaning in, camera flash going off
FRIEND CARD: rule.clean · @spring.cleaning · fresh mint · a hairdresser snapping big scissors, snippets flying
FRIEND CARD: rule.encore · @one.more.time · legend gold, deep purple · a stage magician pulling the same rabbit out of a hat again
FRIEND CARD: rule.clone · @lab.twin · legend gold, neon green · a scientist holding up a flask, an identical one of them behind
```

The friends that use a post's own likes and skips (2026-12-29; all drawn):
```
FRIEND CARD: likes.seen.2 · @number.one.fan · hot pink and white · a superfan in a homemade headband waving two glow sticks, eyes shining
FRIEND CARD: firstlike.seen.5 · @first.crush · soft blush pink · a flustered student with red cheeks peeking over a love letter
FRIEND CARD: liked5.like.x1.5 · @inner.circle · wine red and gold · a smug socialite on a velvet sofa, five friendship bracelets on the raised wrist
FRIEND CARD: skipped3.like.x1.5 · @second.chance · deep red and dusk blue · a hopeless romantic in the rain holding out a slightly crushed bouquet
FRIEND CARD: rule.thirdlike.2 · @brand.deal · mustard and navy · a grinning influencer manager in a sharp blazer, a gold briefcase held open to the camera
FRIEND CARD: rule.skipup.2 · @hard.to.get · icy violet · a cool beauty looking away over one shoulder, sunglasses lowered, one eyebrow up
FRIEND CARD: rule.makeover · @glow.up.era · lilac and gold · a makeover artist with a huge powder brush, a cloud of glitter bursting around them
```

The friends that play with your saves (2027-01-01). Saves' own colour is turquoise `#2fd6c3`: it goes on the clothes and props of all ten, and the background says what each gives (blue, red or purple; the ones that give none of the three: warm cream):
```
FRIEND CARD: saved.each.like.3 · @the.hoarder · turquoise, on Rush red · a smug collector in a zipped-up track jacket hugging a tottering pile of turquoise boxes stuffed with photos, more piles behind
FRIEND CARD: saves.left.seen.8 · @no.bookmarks · turquoise, on Dopamine blue · a carefree surfer with messy hair showing two empty open hands, a pale turquoise open shirt
FRIEND CARD: saved.hit.like.x3 · @reunion.tour · turquoise and silver, on Rush red · three ageing rockers squeezed shoulder to shoulder, the singer in front in a turquoise studded jacket, one fist up
FRIEND CARD: rule.savedup.1 · @slow.burn · turquoise, on Dopamine blue · a serene candle maker holding one tall lit turquoise candle near their face, eyes half closed
FRIEND CARD: rule.backobject · @lost.and.found · turquoise, on warm cream · a lanky old clerk with round glasses, a thin white moustache and a turquoise uniform cap, holding up one lost umbrella with a puzzled look
FRIEND CARD: rule.backpay.1 · @vintage.vic · turquoise, on clout purple · a slick second-hand dealer opening a turquoise coat lined with old watches, one gold coin between two fingers
FRIEND CARD: rule.savedpay.1 · @storage.rent · turquoise and gold, on clout purple · a stern landlady in a turquoise cardigan holding up a huge ring of keys
FRIEND CARD: rule.backagain · @still.a.banger · turquoise, on warm cream · an old-school DJ in turquoise headphones lifting a worn vinyl record
FRIEND CARD: rule.keepsaves · @forever.folder · turquoise, on warm cream · a tiny archivist grandmother clutching a fat turquoise folder tied with string, glaring protectively
FRIEND CARD: rule.savelayer · @in.my.drafts · turquoise, on warm cream · a dreamy writer with a pen behind one ear, one crumpled sheet of paper in their hands turning into glitter and ribbons
```

The friends you ask for a favor (2027-01-01). Favors' own colour is lime `#b6f03c`: clothes and props of all of them, and the background says what each gives (none of the three: warm cream):
```
FRIEND CARD: ask.remove.2 · @not.on.the.list · lime, on warm cream · an enormous, unimpressed club bouncer woman with a shaved head, tiny dark glasses and a lime bomber jacket, one flat palm held out to stop you
FRIEND CARD: ask.swap.3 · @after.you · lime, on warm cream · an absurdly polite old gentleman with a waxed moustache, lime tailcoat and white gloves, bowing and waving you past with one sweeping arm
FRIEND CARD: ask.unlike.2 · @never.happened · lime, on warm cream · a guilty young man in a lime hoodie with the hood half up, a finger on his lips, hiding a big red heart behind his back that peeks out
FRIEND CARD: ask.rush.x2 · @make.some.noise · lime, on Rush red · a sweaty hype man with a high flat-top haircut and a lime tracksuit, mouth wide open, shouting into a lime megaphone
FRIEND CARD: ask.anycat.1 · @fix.it.in.post · lime, on warm cream · a sleepless film editor with messy bun, bags under her eyes and a lime cardigan, draped in loops of film strip, winking with one pair of scissors raised
FRIEND CARD: ask.back.2 · @wait.who.was.that · lime, on warm cream · a nosy woman with oversized cat-eye glasses, a lime trench coat and a lime headscarf, squinting through a huge magnifying glass held up to one eye
FRIEND CARD: ask.snooze.3 · @five.more.minutes · lime, on warm cream · a hopelessly sleepy young man with bed hair, a lime sleep mask pushed up on his forehead and lime pyjamas, yawning and hugging a big lime pillow
FRIEND CARD: ask.drive.1 · @hop.in · lime, on warm cream · a cheeky middle-aged taxi driver woman with a lime flat cap, short grey curls and a lime driving jacket, one thumb pointing over her shoulder to the back seat
FRIEND CARD: ask.trade.1 · @swap.meet · lime, on warm cream · a grinning flea market seller with a big bushy beard, a lime bucket hat and a lime waistcoat, both arms crossed in front of him holding out a teapot in one hand and a rubber duck in the other
FRIEND CARD: ask.layer.1 · @new.look.who.dis · lime, on warm cream · a flamboyant hairdresser with a sculpted lime quiff, a lime smock and perfect eyebrows, hairdryer raised like a pistol by the cheek
FRIEND CARD: ask.score.2 · @good.enough · lime, on warm cream · an impatient office worker woman with a messy ponytail and a lime blazer, rolling her eyes and holding up a big lime stopwatch
FRIEND CARD: ask.coin.x3 · @heads.or.tails · lime, on Rush red · a slick gambler with a pencil moustache, a lime fedora and a lime silk shirt, one eyebrow raised, flipping a big gold coin in the air
FRIEND CARD: ask.stash.1 · @ill.watch.it · lime, on warm cream · a calm, kind old babysitter woman with a silver bun and a lime knitted shawl, gently rocking a big red heart wrapped in a lime baby blanket
FRIEND CARD: ask.likes.1 · @psst.over.here · lime, on warm cream · a shifty street seller with sunglasses and a lime trench coat, holding one side of it open to show rows of small red hearts pinned to the lining
FRIEND CARD: ask.copy.1 · @looks.legit · lime, on warm cream · a nervous art forger with a lime beret, paint on his cheek and a lime smock, holding up a framed portrait of himself that is slightly wrong
FRIEND CARD: ask.better.1 · @youre.so.talented · lime, on warm cream · an over-the-top admirer woman with big blonde curls, starry eyes and a lime ruffled blouse, hands clasped around a lime bouquet
FRIEND CARD: ask.martyr.x4 · @go.without.me · lime, on Rush red · a melodramatic action hero with a torn lime tank top, a lime headband and a plaster on his cheek, one tear running down, fist on his heart
FRIEND CARD: ask.calm.1 · @objection · lime, on warm cream · a fierce courtroom lawyer woman with a sleek black bob and a sharp lime suit, mouth open, pointing straight at the viewer
FRIEND CARD: ask.echo.1 · @what.they.said · lime, on warm cream · a smug celebrity impressionist with slicked hair and a sparkling lime dinner jacket, holding a lime theatre mask of his own face half off, a faint golden glow around him
```

### Objects: master prompt

```
You are the art department for "Doom Scroll", a satirical mobile game about doomscrolling a social-media feed. In this chat you draw the OBJECTS the player buys in the game's online shop: silly gadgets that change a post. Each is a parody product in a shopping-site photo. One picture per message.

FORMAT (every picture)
- Square 1:1 (1024×1024). It will be shown as small as 40 px in a rounded square: ONE object, centred, filling about 70%, nothing touching the edges.
- A glossy product shot in anime style: clean line art, cel shading, shiny highlights, a slight three-quarter view, a soft shadow under it.
- Background: a soft gradient in the object's COLOUR (given on each card). That colour must dominate the object or its light.
- No text, letters, numbers, logos, brand names, price tags or UI. Shapes and symbols only.
- The same style for every object, as if from one product catalogue.

After each picture, reply with ONE line only: <ID> · <product name> · <short description>.
When I paste an OBJECT CARD, draw that object. When I say REDO <ID> <note>, draw it again with the change.
```

### Objects: cards

Format: `OBJECT CARD: <id> · <product name> · <colour> · <what it is>`. The product name is the one in the game (`src/game/names.ts`): a new object, and a new friend's @account, goes there too, with its Spanish.

```
OBJECT CARD: make.hyped · Hype-O-Phone · Hyped gold · a chunky gold megaphone, little four-pointed sparkle stars bursting from its mouth (no lightning bolts: the bolt is Trending's); the game's HYPED sparkle icon (attach reports/hyped-icon.png) big on its side in white as its only logo
OBJECT CARD: make.trending · Trendometer · Trending cyan · a round glossy cyan dial gauge, needle pegged up, cyan sparks; the game's TRENDING bolt icon (attach reports/trending-icon.png) big on its face in white as its only logo, no tick numbers
OBJECT CARD: make.viral · Viral Energy · Viral magenta · a magenta energy-drink can bursting open, fizz and sparks exploding out; the game's VIRAL flame icon (attach reports/viral-icon.png) big on the front in white as its only logo, no lettering
OBJECT CARD: make.relatable · Same Tape · #relatable red · a red VHS tape with a looping-arrow sticker on its label
OBJECT CARD: make.motivation · Grind Mindset · #motivation gold · a thick gold hardcover self-help book, a rising sun and a flexed arm on its cover (no title)
OBJECT CARD: make.duet · Split Buds · #duet blue · an open blue earbuds case, the two buds floating out side by side, a little music note between them
OBJECT CARD: make.bw · Mono Cam · B&W (whole picture black and white, film grain) · a vintage rangefinder film camera
OBJECT CARD: make.sparkle · Glitter Bomb · Sparkle (lilac-white, glitter) · a spray can with a disco-ball cap, spraying a burst of glitter and lens stars
OBJECT CARD: make.goldhour · Golden Ring Light · Gold Hour (warm amber) · a ring light on a small tripod glowing warm sunset gold
OBJECT CARD: make.doodles · Doodle Marker · Doodles (white, pink and yellow marker lines, on a soft pink background) · a fat yellow marker pen with a silly face, its cap off, drawing a loop of hearts and stars in the air
OBJECT CARD: make.glitch · Dodgy Cable · Glitch (cyan and hot pink) · a frayed plug and cable throwing cyan and pink sparks, one slice of it out of place
OBJECT CARD: make.instant · Insta-Flash · Instant (cream-white, on a warm beige background) · a chunky cream instant camera with its flash popping, a blank white-framed photo sliding out of the front (no logo, no colour stripe)
OBJECT CARD: make.pets · Squeak Bone · PETS orange · a big orange squeaky dog-toy bone with a little bite mark
OBJECT CARD: make.fitness · Pump Bell · FITNESS green · a shiny green hex dumbbell, a tiny sweat drop on it
OBJECT CARD: make.food · Sunny Pan · FOOD pink · a pink frying pan with a perfect sunny-side-up egg, steam rising
OBJECT CARD: make.travel · Jetset Case · TRAVEL blue · a blue hard-shell suitcase covered in travel stickers (pictures only, no writing)
OBJECT CARD: make.delete · Unpost Shredder · neutral grey with a red accent · a small desk paper shredder chewing up a photo, strips coming out the bottom
```

**To review (2026-12-29):** the picture of `level.plain` (a dotted outline of a hand) still shows the old idea of playing hands of cards; the game calls them hits now. Left as it is for now (Albert).

For posts and your run, then hands packs, then dark web packs (2026-12-25; drawn 2026-12-26):
```
OBJECT CARD: glow.up · Glow Stick · hot pink · a lipstick glowing like a neon tube
OBJECT CARD: copy.1 · Repost Printer · pale blue · a tiny photo printer spitting out the same picture twice
OBJECT CARD: level.two · Growth Hack · electric blue · a syringe-shaped highlighter with two arrows of light going up
OBJECT CARD: double.clout · Clout Card · violet and gold · a shiny credit card with a crown on it, a second one sliding out from behind
OBJECT CARD: find.objects · Mystery Haul · kraft brown and pink · a half-open parcel, two glowing shapes inside
OBJECT CARD: find.friend · Follow Request · rose · a sealed love letter with a little profile silhouette on its seal
OBJECT CARD: level.plain · Paper Like · grey · a see-through dotted-outline hand
OBJECT CARD: level.doubledouble · Matching Sets · sky blue · two pairs of photo tiles, each pair clipped together
OBJECT CARD: level.triple · Carousel Post · teal · three matching photo tiles fanned out
OBJECT CARD: level.tripledouble · Content House · orange · a little house built from five photo tiles, three and two
OBJECT CARD: level.quad · Perfect Grid · deep red · four matching photo tiles in a square
OBJECT CARD: level.penta · Burst Mode · gold · five matching photo tiles in a star
OBJECT CARD: copy.2 · Clone Vat · toxic green · a glass tank with two identical photos floating in it
OBJECT CARD: purge.4 · Wipe Bomb · toxic green · a round black bomb with a trash-can lid, fuse lit
OBJECT CARD: mix.one · Feed Blender · toxic green · a blender turning four colours of photos into one
OBJECT CARD: swap.3 · Shady Trade · toxic green · a gloved hand swapping one plain photo for three shiny ones
OBJECT CARD: find.rare · Burner Phone · toxic green · a cracked flip phone with sunglasses on, an empty wallet beside it
OBJECT CARD: level.all · The Source Code · toxic green · a cube of glowing green light with a galaxy inside
OBJECT CARD: find.legend · The Oracle · toxic green and gold · a crystal ball with a golden star silhouette inside
OBJECT CARD: layer.random · Mystery Machine · candy red · a slot machine with a star, a camera and a hashtag on its reels
OBJECT CARD: copy.last · Rewind Button · electric blue · a chunky remote with one giant rewind button
OBJECT CARD: cash.friends · Friend Appraiser · money green · a set of scales weighing a tiny crowd against gold crowns
OBJECT CARD: level.most · Habit Tracker · deep purple · a telescope pointing at a wall calendar full of ticks
OBJECT CARD: slot.friend · Extra Chair · toxic green · a wobbly folding chair with a reserved sign, a dead phone battery under it
OBJECT CARD: up.friend · Glow-Up Cocoon · toxic green · a glowing cocoon with a designer shoe sticking out
```

## Part 4: bad posts (2026-12-20)

The user picked these on 2026-12-20: each bad post kind gets one recurring character, **4 pictures each to start** (16, plus a sheet each), all in **grey**: cool grey and slate (#d7d2cc → #304352, the bad posts' colour in `BAD_COLORS`), other colours only as small accents. **Your ex is the most beautiful girl in the whole game.** Same master prompt as the girls (Part 1), with BAD POST in place of a category and the grey colour line; same headroom, same tone rules, every one an adult in her 20s. One ChatGPT project per character, sheet first.

Each picture gets its own caption (in the character's voice, matching the picture): `BAD_POSTS[kind].captions` in `src/game/deck.ts`, in picture order, with her id in `who`.

**Done (2026-12-20):** the 4 sheets and 01-04 of each, made in their ChatGPT projects (Elle, Tiffani, Mimi, Roxy; sheets in `reports/post-art-sheets/`). Files: one folder per kind, `assets/posts/bad/<kind>/<who>-<n>` (bad/ex/ Elle, bad/ad/ Tiffani, bad/clickbait/ Mimi, bad/ragebait/ Roxy; the kind is `deck.ts` BAD_POSTS[kind].who). By id only: not in a category's pile or the gift chat, but in the Gallery under Ads; `--index` writes each kind's ids to `artIds.generated.ts` BAD_PIC_IDS. A bad post shows one of its own kind's pictures (`postArt.ts` badPic: the 3 cards of a kind get different ones) and the caption written for it. More pictures: add the file, the caption at its place in `captions`, run `post-art.ts --index`.

### BAD POSTS

CHARACTER CARD: bad/ex (Your ex, @your ex)
Name: Elle
Look: the most beautiful girl in the whole collection: long, soft, wavy ash-blonde hair, grey-blue eyes with long lashes, a small beauty mark under her left eye, a gentle, knowing smile. Effortless and elegant, never overdone.
Body type: tall and slender, graceful, long legs.
Signature outfit and colours: soft greys and silver: an oversized grey hoodie (yours, she never gave it back), grey knits, a grey satin dress for nights out, thin silver jewellery.
Personality: she's doing great without you and makes sure you see it. Calm, glowing, a little cruel without ever saying anything.
How flirty: teasing; a knowing "you miss me, don't you" look over her shoulder; never obscene.
Sheet expressions: soft smile, laughing, knowing look over the shoulder.
Pictures: 01 mirror selfie in the grey satin dress at a glamorous party, glowing glow-up ("new year, new me 💅"); 02 a café terrace, laughing at someone off-frame, only his hand on the table holding hers ("so happy rn 🙂"); 03 curled up on a sofa in YOUR grey hoodie, coffee in both hands, a sly smile at the camera ("still the comfiest hoodie i own"); 04 sunset on a grey beach, wind in her hair, looking back over her shoulder, a man's blurred silhouette waiting behind her ("finally with someone who gets me").
Picture 8 (2026-12-31, new): 8 = under someone else's umbrella.

CHARACTER CARD: bad/ad (Ad, @Sponsored)
Name: Tiffani
Look: a TV-shopping host: glossy platinum hair in a perfect high ponytail, big bright eyes, a frozen, too-perfect customer-service smile with sparkling teeth, a tiny headset mic.
Body type: average height, slim.
Signature outfit and colours: a fitted grey blazer and pencil skirt, a blank silver name badge, grey heels; the products glow with fake sparkle.
Personality: relentlessly upbeat, never stops selling, the smile never moves even when things go wrong.
How flirty: not flirty: salesy (a wink and a thumbs-up at the product).
Sheet expressions: frozen TV smile, wink with thumbs-up, urgent "act now!" face.
Pictures: 01 presenting a grey mattress floating in a beam of studio light, sparkles, thumbs-up ("This mattress will fix your life"); 02 an urgent face beside a giant ringing alarm clock and a huge blank price tag, shopping bags flying ("90% OFF (ends in 00:59)"); 03 sitting on a pile of cash with a glowing laptop, the same frozen smile ("Learn to code in 7 days!!"); 04 demonstrating a ridiculous kitchen gadget that is exploding into flour and batter behind her, the smile never moves ("But wait, there's MORE").
Picture 9 (2026-12-31, redrawn after the review): 9 = instead of 7, a new scene: inside your fridge at night, offering a glowing silver sandwich.

CHARACTER CARD: bad/clickbait (Clickbait, @TopTenFacts)
Name: Mimi
Look: messy grey-dyed hair in two space buns, huge expressive eyes, big eyebrows, permanent open-mouth shock.
Body type: short and petite.
Signature outfit and colours: an oversized grey merch hoodie (no text), chunky headphones around her neck; the pictures use red circles and big red arrows, like video thumbnails (no letters or numbers).
Personality: everything is the most insane thing she has ever seen. Lives for the reaction face.
How flirty: not flirty: dramatic.
Sheet expressions: hands-on-cheeks gasp, pointing in disbelief, screaming.
Pictures: 01 hands on her cheeks, gasping at the camera, a red circle and red arrow on a blurry shape in the dark background ("you WON'T believe #7"); 02 holding a glowing mystery box, lid lifted a crack, jaw on the floor ("what's in the box?? (gone wrong)"); 03 holding up an ordinary banana like a miracle, pointing at it, red arrow ("doctors HATE this one trick"); 04 running toward the camera screaming while a huge fake explosion goes off behind her ("this changes EVERYTHING").
Picture 8 (2026-12-31, new): 8 = magnifying glass on a slice of toast.

CHARACTER CARD: bad/ragebait (Rage bait, @hot_takes_only)
Name: Roxy
Look: short choppy grey hair under a backwards black cap, half-lidded eyes, a smug lopsided grin, often blowing a bubble-gum bubble.
Body type: medium height, wiry.
Signature outfit and colours: a black leather jacket over a grey tee, ripped grey jeans, chunky sneakers.
Personality: says and does the most annoying thing on purpose and holds your eye while doing it.
How flirty: smug-teasing (a smirk that dares you to comment).
Sheet expressions: smug grin, bubble-gum bubble, innocent "what?" shrug.
Pictures: 01 squeezing ketchup onto a pineapple pizza, eye contact, smirking ("pineapple AND ketchup. cope 🍍"); 02 doing bicep curls in the squat rack while a queue of angry lifters waits behind her ("curls in the squat rack. it's my gym too"); 03 a big selfie in a museum, her head blocking a famous portrait while the crowd behind her fumes ("i didn't come for the painting"); 04 pouring milk into an empty bowl first, cereal second, overflowing, smug ("milk first. fight me 🥛").
Picture 8 (2026-12-31, new): 8 = blocking the escalator.
Pictures 9-10 (2026-12-31, redrawn after the review): 9 = 5, seen from the screen, a foot on each of two seats in front, people complaining behind her; 10 = 7, from across the table, true sizes.

---

## Part 5: chibi moods (2026-12-21)

The user picked these on 2026-12-21: every girl, the 16 and the 4 bad-post girls, gets a **chibi** version with **9 moods**. These are 8 moments of the game plus *excited*, a step between win and jackpot. They are meant for the cash-out animation. **One sheet per girl**: a 3×3 grid in a fixed order, made in her own ChatGPT project with her character sheet attached. Then each cell is cut out to a transparent PNG.

The 9 moods, in grid order (row by row):
1. **hello**: waving hi, bright smile
2. **tease**: smug grin, finger pointing at the viewer
3. **win**: happy, fist pump
4. **excited**: jumping, sparkling eyes, both arms up
5. **jackpot**: ecstatic, star-shaped eyes, sparkles and confetti burst
6. **bust**: shocked, crying big anime tears
7. **thanks**: grateful, hands together, a small heart above her
8. **flirty**: her own flirty look from her card (a wink, a blown kiss); for the not-flirty ones, her card's version (salesy wink, dramatic, smug)
9. **good night**: sleepy, yawning, rubbing one eye, pillow or blanket

Message (`<ID>`, name and colour filled in per girl; her sheet attached):
```
<ID>-chibi: a CHIBI MOOD SHEET of <Name> (her character sheet attached: same face, hair, eye colour, marks and signature outfit, in chibi form).
FORMAT: square 1:1. A 3×3 grid of 9 separate chibis of her, each full body (about 2.5 heads tall, big head, small body), centred in its own cell with a clear empty gap around it. Same size and same outfit in all 9.
BACKGROUND: pure flat WHITE everywhere, no floor, no shadows on the ground, no grid lines, no frames, no scenery. Every chibi has a clean dark outline.
STYLE: the same anime style as the collection, cute chibi proportions, cel shading. Her colours: <colour line>. She is an adult in her 20s drawn in chibi style: cute, never childlike in outfit or behaviour; never obscene.
NO text, letters, numbers or speech bubbles with words. Small effect marks are fine (sparkles, hearts, tears, sweat drops, confetti, a sleepy bubble without letters).
THE 9 MOODS, row by row, left to right:
1 hello: waving hi, bright smile.
2 tease: smug grin, pointing at the viewer.
3 win: happy, fist pump.
4 excited: jumping, sparkling eyes, both arms up.
5 jackpot: ecstatic, star-shaped eyes, sparkles and confetti burst around her.
6 bust: shocked, crying big anime tears.
7 thanks: grateful, hands together, a small heart above her.
8 flirty: <her flirty line>.
9 good night: sleepy, yawning, rubbing one eye, hugging a pillow.
Her personality shows in every mood: <her personality>.
After the image, reply with ONE line only: <ID>-chibi · done.
```

Files: the sheet arrives as `reports/incoming/more/<girl>-chibi.jpg`. Each cell is cut to `assets/girls/chibi/<girl>/<mood>.webp` by `npx tsx scripts/chibi-cut.ts reports/incoming/more/<girl>-chibi.jpg` (transparent, with a white sticker border and a faint shadow; sparkles, hearts and tears go with the nearest chibi).
