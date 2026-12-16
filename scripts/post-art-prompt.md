# Doom Scroll: image chat prompt

How to use it:
- **Part 1** is the master prompt. Paste it as the first message of the image chat.
- **Part 2** has the girl cards. Paste a card when that girl is ready, either alone or after Part 1.
- **When a girl is defined or changed here,** paste her new card into the image chat.
- **Commands** you type in the image chat: `NEXT`, `REDO fitness/freya-04 <what to change>`, `STATUS`.
- **Better than a bare NEXT:** give each picture its ID, its shot and its scene yourself (e.g. `fitness/rin-04: Side profile with strong rim light: karate kata in a dojo ...`) and repeat the HEADROOM and COLOUR lines. A bare NEXT let ChatGPT pick an off-card pose and drift from the green.
- **Low-angle shots** put her face up under the buttons unless the message says where it goes: add "her FACE in the middle third of the image, about 30-45% down".
- **Still to redo** (one message each, in the girl's own chat): Freya 01-11 (made before the headroom rule; faces behind the Seen/Like boxes), Rin 06 (bouldering framed around her backside), Kaede 03 (tennis, skirt flaring at the bottom) and 04 (free kick: seen from behind, a "10" on the jersey), Nia 09 (cliff jump: face at the box edge, framed around her backside).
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
- HEADROOM: the game's buttons cover the top of every picture. Keep the top 22% of the image (about the top 340 px of 1536) as empty background only (ceiling, sky, wall, lights): no head, hair, face or hands there. Her head (and any reflection of it) starts about a quarter of the way down. Close-ups too: frame them a little lower. (Sheets don't need it.)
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
- PETS: animals are ALWAYS in the picture and are the main subject in most of them (at least 8 of 13). The girl can be the centre in the others, but an animal must still be clearly there. Show the animals' personality: cute, funny, chaotic. Close-ups where she is only partly visible (hands, a shoulder, blurred behind the pet) are welcome.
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
Already done: all 13 (fitness/freya-01 to fitness/freya-13).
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
Already done: all 13 (01 yoga sunrise, 02 aerial silks low angle, 03 pilates from above, 04 karate profile, 05 kendo dutch angle, 06 bouldering from behind, 07 tai chi candid, 08 ballet barre mirror, 09 handstand wide, 10 waterfall close-up, 11 matcha POV, 12 slackline detail, 13 splits selfie).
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
Already done: 01 to 04 (new set). Her old first set was taken out of the game; it is backed up in reports/old-kaede and in git history. Sheet: reports/post-art-sheets/kaede-sheet.jpg.
Plan for the rest, one message each (ID: shot: scene), in her chat "Generate Anime Game Pictures":
05 from behind, looking back over her shoulder: badminton, ready to serve, cocky grin and a wink
06 detail shot: softball bat and ball sharp in front, her mid-swing blurred behind
07 candid, a friend filmed it: dodgeball chaos, she laughs as a ball flies past a teammate
08 top-down bird's-eye view: sprint start, crouched in the blocks on a green track
09 POV: the viewer is in the team huddle, her hand in the middle, shouting a pep talk
10 unusual light (night floodlights in rain): arguing nose to nose with the referee, three-quarter view
11 extreme close-up, framed low: furious in an ice bath after the game, steam and ice
12 selfie from above: lifting the trophy with the team behind her, laughing
13 reflection: in the locker-room mirror, pointing at the camera, challenging the viewer to a 1v1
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
Already done: all 13, in her chat "Game Image Guidelines" (01 surf dutch angle, 02 trail run wide, 03 mountain bike low angle, 04 kayak from above, 05 skate bowl candid, 06 lake reflection, 07 backpack from behind, 08 marathon dino costume POV, 09 cliff jump profile, 10 campfire night, 11 via ferrata selfie, 12 snowboard detail, 13 collapsed close-up). Sheet: reports/post-art-sheets/nia-sheet.jpg.
```

### PETS · FOOD · TRAVEL
To be defined: 4 girls each, with their animals, dishes and places.
