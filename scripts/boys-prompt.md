# Doom Scroll: the boys and the character selection portraits

Started 2026-12-25. Kept apart from `post-art-prompt.md` because the relay scripts read every card in that file as a girl.

**Decided (2026-12-25):**
- 20 boys: 4 per category plus 4 for the bad posts, each paired with one girl. A pair shares the category, the hobby, the heart of the personality and one or two small links (a colour, a mark). The pet boys have **their own animals**: cats, a dog, rodents and birds like the girls, but new ones with new designs (user, 2026-12-25). **Everything else is his own** (user, 2026-12-25, after the test pair): hair, clothes, build and his own take on the hobby. Never the girl redrawn as a man. His name starts with the same letter as hers.
- **Never the same picture for both** (user, 2026-12-25): his poses, props and situations are new, in the portraits now and in his feed pictures later.
- One ChatGPT project per boy, named after him.
- For now each boy gets a **reference sheet** and a **chibi mood sheet**. No feed pictures yet.
- All 40 characters get one **selection portrait** in the same style, on their category's colour.
- Order: the user reads the cards, then one test pair (Freya and Finn), then the rest after the user's OK.
- **All made (2026-12-25, 22:45):** the 20 boys' sheets and chibis, and the 40 portraits, in the game (`npx tsx scripts/character-art.ts`; `FACE_AT` there centres each roster tile). None needed redoing.
- **Test pair made (2026-12-25), style approved:** Finn's sheet, his chibis (`assets/boys/chibi/finn`, cut with `chibi-cut.ts --boys`), and the portraits of Freya and Finn (`reports/post-art-sheets/<id>-portrait.jpg`).

| Category | Pairs |
|---|---|
| Fitness | Freya / Finn · Rin / Ren · Kaede / Kenji · Nia / Niko |
| Pets | Hana / Haru · Sol / Silas · Yara / Yusuf · Pip / Percy |
| Food | Mei / Ming · Bianca / Bruno · Lulu / Louis · Ama / Ato |
| Travel | Lena / Lars · Marisol / Mateo · Juno / Jude · Priya / Pranav |
| Bad posts | Elle / Eliot (ex) · Tiffani / Trent (ads) · Mimi / Milo (clickbait) · Roxy / Rex (rage bait) |

## Colours
- fitness: fresh green and emerald, #5ee07a → #139a5f
- pets: warm orange and tangerine, #ffa24d → #e8590c
- food: raspberry pink and crimson, #ff6b8a → #c2185b
- travel: sky blue and cobalt, #5aa9ff → #2b59d9
- bad: cool grey and slate, #d7d2cc → #304352

## 1. Reference sheet (new chat in his project, HER sheet attached)
```
You are the art department for "Doom Scroll", a satirical mobile game about doomscrolling a social-media feed at night. The characters come in pairs: a girl and a boy who share a category and a hobby. The attached image is the finished sheet of the girl, <Her name>. Make the sheet of the boy of her pair, <Name>.

FROM HER SHEET take only: the anime drawing style (modern TV-anime key visual, clean line art, cel shading), the image shape and orientation, and the plain light background in the category colour (<colour line>).
HE IS HIS OWN PERSON. The two share a hobby and an attitude, like two friends from the same scene, not twins. Design him from his card: his own face, hair, build and clothes. Do NOT copy her hairstyle, outfit, accessories or poses, and do not draw a male copy of her. If you put them side by side, nobody should think it is the same person.

<his card>

THE SHEET: full-body front view in a pose that shows his personality, a back view, plus three face close-ups with the expressions on his card. If his card names animals, draw those animals next to him, all of them, exactly as described on his card. They are NOT the animals on her sheet: do not copy hers. Drawn in the anime style with natural animal eyes, never human-style eyes.
RULES: he is an adult in his mid 20s, never childlike. His own body type as written, not exaggerated. Playful, never obscene. No text, letters, numbers, logos or watermarks.
Create the image now. After it, reply with ONE line only: <category>/<id>-sheet · done.
```

## 2. Chibi mood sheet (his sheet attached)
The message in `post-art-prompt.md` Part 5, plus a line asking for his own poses and props, with he/his/him in place of she/her: the same 9 moods in the same order, on the same white 3×3 grid, so `scripts/chibi-cut.ts` cuts them.

## 3. Selection portrait (all 40; the character's own sheet attached)
From the second one on, the approved test portrait is attached too, as the style and framing reference.
```
<category>/<id>-portrait: the CHARACTER SELECTION PORTRAIT of <Name>, for the screen where the player picks who to play as. The attached sheet is <Name>: match the face, hair, eye colour, marks and signature outfit exactly.
ONE SET: 40 characters get this same portrait, so the framing and style must be identical in all of them.
FORMAT: portrait 2:3 (1024×1536), full bleed. One person, one picture.
FRAMING: chest up, body turned very slightly, FACE STRAIGHT TO THE CAMERA, eyes looking at the viewer. Centred. The top of the hair is about 12% down, the eyes about 38% down; the head with its hair is about 40% of the image height, so both shoulders and the upper chest fit. Nothing cropped at the top.
FACE: young, attractive and lively, clearly mid 20s, soft anime shading, bright detailed eyes with highlights, a natural neck. Relaxed shoulders: a charming profile picture, never a stiff ID photo.
EXPRESSION: <portrait expression>.
POSE: <portrait pose>. This pose belongs to this character only; nothing covers the face.
BACKGROUND: only the category colour, no scenery: a smooth gradient of <colour line>, one broad lighter diagonal band behind the shoulders and faint halftone dots in the corners. The colour must be unmistakable at thumbnail size.
LIGHT: soft key light from the upper left, a clear rim light in the category colour along the hair and shoulders.
STYLE: anime, modern TV-anime key visual, clean line art, cel shading, highly polished, the same as the sheet.
RULES: an adult in their 20s. Tasteful. No text, letters, numbers, logos, frames, borders or UI. No other people.
Create the image now. After it, reply with ONE line only: <category>/<id>-portrait · done.
```

Expression and pose, one per character, never repeated:

| Who | Expression | Pose |
|---|---|---|
| Freya | confident smirk | protein shaker held up beside her shoulder (done, 2026-12-25) |
| Finn | playful wink and an open grin | a small green towel around his neck, both hands pulling on its ends |
| Rin | calm, a tiny proud smile | both hands around a small steaming tea bowl at chest height |
| Ren | serene, one eyebrow slightly raised | a wooden training sword resting across his shoulders behind his neck, one wrist hung over it |
| Kaede | cocky grin | spinning a basketball on one fingertip beside her head |
| Kenji | huge shouting grin | one fist raised beside his face, the captain's armband showing |
| Nia | "trust me" grin | a thumbs-up toward the camera, her other hand lifting her sunglasses |
| Niko | wild laugh | a coil of green climbing rope over one shoulder, scratching the back of his head |
| Hana | sleepy smile | Sumi the black cat draped around her neck like a scarf |
| Haru | half-asleep, one eye open | Pudding the cream Siamese sitting on top of his head, mid-complaint |
| Sol | warm, confident smile | the whistle between two fingers near her lips |
| Silas | big dimpled laugh | Tyson the tiny Chihuahua glaring from the crook of one of his big arms |
| Yara | shy smile | Churro the guinea pig held up against her cheek |
| Yusuf | delighted, wide-eyed | Bolt the golden hamster peeking out of his hair, Professor the red squirrel on his shoulder, a tiny screwdriver in his hand |
| Pip | cheerful, whistling | Mango the lovebird perched on her raised finger |
| Percy | surprised laugh | Captain the cockatiel pulling a strand of his hair, binoculars around his neck |
| Mei | slow sly smirk | a dumpling held in chopsticks toward the camera |
| Ming | bored stare with the hint of a smirk | arms crossed, tattoos showing, a grilled skewer sticking out of the corner of his mouth |
| Bianca | singing with joy, eyes on the viewer | a wooden spoon held like a microphone |
| Bruno | mock outrage turning into a grin | one hand in the pinched-fingers Italian gesture beside his face |
| Lulu | sweet smile, frosting on her nose | a tiny camera held up beside her cheek |
| Louis | very serious, one eyebrow raised, a dot of cream on his nose | a small cake fork held up like an expert about to give a verdict |
| Ama | slow confident smile | a pink cocktail glass raised in a toast |
| Ato | charming half-smile | a cocktail shaker held up over one shoulder, mid-shake |
| Lena | quiet smile, wind-pink cheeks | both hands holding the edges of her blue fur-lined hood |
| Lars | shy, gentle smile | a tiny square of chocolate held between two huge fingers, offered to the camera |
| Marisol | sultry half-smile | biting the arm of her sunglasses |
| Mateo | bright, wet-haired grin | one arm around an upright blue surfboard, his other hand making the shaka sign |
| Juno | sly smile | a film camera lowered just below her eyes |
| Jude | cool, curious look | headphones around his neck, making a picture frame with the fingers of both hands beside his face |
| Priya | delighted smile | a sketch notebook hugged to her chest, a pencil behind her ear |
| Pranav | amazed, eyebrows up | holding a small brass compass up, a rolled map under his arm |
| Elle | soft, knowing smile | chin resting on the back of her hand, sleeve of the grey hoodie over her fingers |
| Eliot | gentle, heartbreaking half-smile | one hand running through his hair, a grey scarf loose around his neck |
| Tiffani | frozen TV smile | both hands presenting an invisible product beside her face |
| Trent | dazzling fake grin with one sparkling tooth | finger guns with both hands toward the camera |
| Mimi | open-mouth shock | both hands on her cheeks |
| Milo | jaw dropped, eyes bulging | glasses sliding off his nose, one shaking finger pointing past the camera |
| Roxy | smug lopsided grin | blowing a grey bubble-gum bubble, two fingers tipping her cap |
| Rex | smug, looking over tiny sunglasses | a small speaker held on his shoulder next to his ear |

## 4. The cards

### FITNESS
```
CHARACTER CARD: fitness/finn
Name: Finn (pair: Freya)
Look: long blond hair in a messy half-up bun with loose strands, bright blue eyes, a small beauty mark under his left eye, light stubble, a confident smirk.
Body type: muscular and defined, broad shoulders, narrow waist: a gym-goer's build.
Signature outfit and colours: fitted green tank top, black joggers, white sneakers, a green wristband.
Personality: gym rat who loves mirror selfies, chases personal records, always carries a protein shaker, knows people watch him lift.
How flirty: playful-flirty (winks, smirks, blowing kisses).
Sheet expressions: smirk, laugh, wink.
```
```
CHARACTER CARD: fitness/ren
Name: Ren (pair: Rin)
Look: long straight black hair in a high samurai-style topknot with two loose strands, calm grey eyes, a thin old scar through one eyebrow, high cheekbones, a deadpan face.
Body type: tall, lean and wiry, long arms, the posture of a swordsman.
Signature outfit and colours: a sleeveless dark green martial-arts top, wide black hakama trousers with a green sash, white cloth wraps on both forearms, straw sandals.
Personality: a kendo and archery man who speaks about four words a day, sweeps the dojo before sunrise, and beats everyone without seeming to notice.
How flirty: a little (a calm, knowing look).
Sheet expressions: unreadable calm, one raised eyebrow, a rare warm smile.
```
```
CHARACTER CARD: fitness/kenji
Name: Kenji (pair: Kaede)
Look: short spiky dark-brown hair shaved at the sides, brown eyes, thick eyebrows, a plaster across the bridge of his nose, a chipped-tooth grin.
Body type: big and heavy-set, a rugby player's build with a thick neck and huge legs.
Signature outfit and colours: a green and white varsity jacket over a mud-stained green rugby shirt, a white captain's armband, black shorts, long green socks, a mouthguard hanging from his collar.
Personality: the loudest man on any pitch: gives pep talks to strangers, cries when his team wins and demands a rematch at everything, even board games.
How flirty: a little (cocky grins, flexing after a win).
Sheet expressions: roaring with joy, crying proudly, fierce determination.
```
```
CHARACTER CARD: fitness/niko
Name: Niko (pair: Nia)
Look: short sun-bleached copper hair sticking out in every direction, amber eyes, a full short beard, a peeling sunburnt nose, freckles, a mountain-line tattoo around one forearm.
Body type: average height, compact and very strong, a climber's back and forearms.
Signature outfit and colours: a faded green sleeveless shirt, grey climbing trousers rolled to the calf, a harness with carabiners, chalk-white hands, sandals.
Personality: a climber and wild camper who says "it's probably fine", cooks on a stove that has exploded twice, and has slept in more trees than beds.
How flirty: a little (easy-going, cheeky).
Sheet expressions: wild laugh, "it's probably fine" shrug, hanging-on panic.
```

### PETS
```
CHARACTER CARD: pets/haru
Name: Haru (pair: Hana)
Animals: two cats. Biscuit: a gigantic fluffy grey long-haired cat with a white chest and green eyes, majestic and always in the way. Pudding: a small cream Siamese with a dark brown face and slightly crossed blue eyes, who complains loudly about everything.
Look: messy dark-brown hair with faded ash-pink ends, sleepy hazel eyes with faint bags under them, big square glasses, always a few cat hairs on him.
Body type: very tall and lanky, always slouching.
Signature outfit and colours: an orange hoodie with cat ears on the hood, checked pyjama trousers, giant cat-paw slippers.
Personality: a night-shift programmer who works in bed with a cat on the keyboard, sleeps at noon, and apologises to the cats when he moves.
How flirty: a little (a slow, sleepy smile).
Sheet expressions: one eye open, sheepish laugh, betrayed (a cat sat on his work).
```
```
CHARACTER CARD: pets/silas
Name: Silas (pair: Sol)
Animals: Tyson: a tiny black-and-tan Chihuahua with huge ears, one folded over, and an orange spiked collar, bad-tempered, convinced he is the biggest dog in the world, and the only dog Silas is afraid of.
Look: dark skin, short black twists with faded sides, a full, well-shaped beard, warm brown eyes, big dimples, a small notch in one ear.
Body type: huge: very tall, broad and heavy, arms like tree trunks, a soft belly.
Signature outfit and colours: an orange work vest full of dog treats over a cream henley shirt, dark cargo trousers, heavy boots, a thick leather training glove on one hand.
Personality: a gentle giant who rescues and trains the dogs nobody else can handle, speaks to them in a tiny baby voice, and is completely ruled by one furious tiny Chihuahua.
How flirty: playful-flirty (a dimpled wink).
Sheet expressions: big dimpled laugh, melting baby-talk face, nervous sweat (Tyson is angry).
```
```
CHARACTER CARD: pets/yusuf
Name: Yusuf (pair: Yara)
Animals: new rodents, his test pilots. Bolt: a golden hamster with stuffed cheeks and tiny goggles. Cog: a round pearl-grey dwarf hamster who sleeps through everything. Widget: a slim sandy gerbil with a tufted tail, fast and always escaping. Professor: a red squirrel with one torn ear, very serious.
Look: light brown skin, short curly black hair with one purple streak at the front, dark eyes behind thick round goggles pushed up on his forehead, a pencil behind his ear, a smudge of glue on his chin.
Body type: short and slim, quick hands.
Signature outfit and colours: an orange workshop boilersuit with the sleeves tied around his waist over a white tee, a tool belt full of tiny tools and snacks, mismatched socks.
Personality: an inventor who builds motorised rodent rollercoasters and tiny lifts, talks far too fast about them, and is out-smarted by the rats every day.
How flirty: a little (flustered, drops things).
Sheet expressions: mad-inventor delight, flustered blush, horrified (something is on fire).
```
```
CHARACTER CARD: pets/percy
Name: Percy (pair: Pip)
Animals: new birds. Captain: a grey cockatiel with a yellow crest and round orange cheeks, who whistles orders. Pea: a tiny bright yellow budgie, shy. Gustav: a big white cockatoo with a yellow crest, a drama queen who dances when upset.
Look: clearly an adult man in his mid twenties; a blond, sun-bleached mullet with bird-pulled ends, big green eyes, round rosy cheeks, a sunburnt nose, a gap between his front teeth.
Body type: chubby and soft, round shoulders.
Signature outfit and colours: an orange short-sleeved shirt printed with leaves, beige shorts with too many pockets, binoculars around his neck, hiking socks and sandals, a small feather on his bucket hat.
Personality: an over-excited birdwatcher who does perfect bird impressions at the worst moments and introduces his birds as his managers.
How flirty: barely (wholesome, goofy).
Sheet expressions: mid bird call, gasping at a rare bird, giggling.
```

### FOOD
```
CHARACTER CARD: food/ming
Name: Ming (pair: Mei)
Look: black hair shaved at the sides with a short bleached-white top fading to hot pink at the tips, sharp dark eyes, a black face mask pulled down under his chin, a silver lip ring, tattoo sleeves of chilli peppers, koi and a dragon.
Body type: broad and solid, strong tattooed arms, a brawler's shape.
Signature outfit and colours: a black sleeveless tee, a worn black leather grill apron with hot-pink stitching, ripped grey jeans, heavy boots, silver rings, a motorbike helmet with little bat ears clipped to his belt.
Personality: a night-market grill cook with a scary face who rides a loud motorbike, serves dangerously spicy skewers, scores your reaction out of 10 in a flat voice, and secretly feeds every stray cat in the alley. Not goth: a tattooed street punk.
How flirty: playful-flirty (a slow smirk through the smoke of the grill).
Sheet expressions: bored stare, slow smirk through smoke, caught being soft (blushing, looking away).
```
```
CHARACTER CARD: food/bruno
Name: Bruno (pair: Bianca)
Look: olive skin, slicked-back black hair, a magnificent curled moustache, warm brown eyes, thick expressive eyebrows, flushed cheeks.
Body type: big and barrel-chested with a round belly and thick forearms, light on his feet.
Signature outfit and colours: a raspberry-striped shirt with rolled sleeves, burgundy braces, a white waist apron, a small gold chain, a tomato tattoo on one forearm.
Personality: a pizzaiolo who throws dough to the ceiling, insults the oven, hugs every customer and takes it personally when you leave a crust.
How flirty: playful-flirty (kisses his fingertips, a moustache twirl).
Sheet expressions: booming laugh, deep personal offence, chef's kiss.
```
```
CHARACTER CARD: food/louis
Name: Louis (pair: Lulu)
Look: clearly an adult man in his late twenties; neat strawberry-blond hair combed into a side part, thin gold-rimmed glasses, hazel eyes, faint freckles, a small well-kept goatee.
Body type: tall and thin, a very straight back.
Signature outfit and colours: a raspberry-pink waistcoat over a white shirt, a burgundy bow tie, tailored grey trousers, polished shoes, a tiny silver cake fork in his breast pocket like a pen.
Personality: a feared pastry critic in public, who judges a croissant by its sound, and cries real tears at a good cream puff when he thinks nobody is looking.
How flirty: a little (very polite, then a surprising wink).
Sheet expressions: ice-cold judgement, secret tears of joy, embarrassed with cream on his nose.
```
```
CHARACTER CARD: food/ato
Name: Ato (pair: Ama)
Look: strikingly handsome: deep brown skin, a sharp high-top fade with waves shaved into the sides, warm amber eyes, a clean jaw with a thin moustache, one small gold hoop earring.
Body type: tall, broad-shouldered and athletic, dancer's grace.
Signature outfit and colours: a deep pink velvet dinner jacket over an open black shirt, slim black trousers, a gold watch, a pink pocket square.
Personality: a showman bartender who throws bottles behind his back, sets drinks on fire, remembers everyone's order and tells a different life story every night.
How flirty: very flirty (a slow smile, sliding you a glass without breaking eye contact). Tasteful.
Sheet expressions: charming half-smile, showing off mid-trick, laughing with his eyes shut.
```

### TRAVEL
```
CHARACTER CARD: travel/lars
Name: Lars (pair: Lena)
Look: a thick reddish-brown beard with a bit of frost in it, short messy hair under a knitted blue beanie, small kind grey-blue eyes, wind-red nose and cheeks.
Body type: enormous: a bear of a man, very tall, wide and heavy.
Signature outfit and colours: a chunky blue Nordic-pattern wool jumper, dark braces, heavy snow trousers, big boots, an ice axe on his back, a tiny enamel mug on a string.
Personality: a mountain-hut keeper who carries fridges up glaciers, hardly speaks, knits in storms, and is shy around anyone who isn't a goat.
How flirty: barely (goes red and looks at his boots).
Sheet expressions: shy smile, quiet wonder, bright red with embarrassment.
```
```
CHARACTER CARD: travel/mateo
Name: Mateo (pair: Marisol)
Look: the most attractive boy in the whole game: sun-kissed tan skin, short dark hair, wet and pushed back with sun-lightened ends, honey-brown eyes, a sharp jaw with light stubble, a bright grin, a wave tattoo across one shoulder, a shell on a leather cord.
Body type: athletic surfer's build, broad shoulders, toned.
Signature outfit and colours: a blue wetsuit peeled down to the waist with its sleeves tied, bare feet, a cobalt-blue surfboard.
Personality: a surfer who is late to everything because of the waves, high-fives strangers, naps in hammocks, and can't walk past a mirror.
How flirty: very flirty, the most flirty boy in the game (winks, a lazy grin, water-dripping hair flips). Tasteful.
Sheet expressions: bright grin, lazy wink, shaking water out of his hair.
```
```
CHARACTER CARD: travel/jude
Name: Jude (pair: Juno)
Look: straight black hair falling over one eye with a silver-blue streak, narrow brown eyes, a small star-shaped earring, a thin silver ring in his eyebrow, pale skin.
Body type: slim and light, average height, always half crouched, ready to climb.
Signature outfit and colours: an oversized cobalt-blue technical parka with straps, black joggers, fingerless gloves, white high-top trainers, chunky headphones around his neck, a small camera drone.
Personality: a night explorer who climbs cranes for the view, films cities from the roofs with his drone, never says how he got in, and is scared only of pigeons.
How flirty: a little (a quiet, daring look).
Sheet expressions: cool stare, a rare excited grin, terrified (a pigeon).
```
```
CHARACTER CARD: travel/pranav
Name: Pranav (pair: Priya)
Look: warm brown skin, short wavy black hair, a thick full beard with a neat edge, big dark eyes, round tortoiseshell glasses, a dusty nose.
Body type: stocky and sturdy, short legs, strong hands.
Signature outfit and colours: a blue field jacket with rolled sleeves over a cream shirt, a blue checked scarf, dusty khaki shorts, knee socks, a satchel stuffed with maps and brushes.
Personality: an archaeologist who gives a full lecture about any rock, licks things to date them, and has been thrown out of nine museums for touching.
How flirty: a little (nerdy charm, offers you his magnifying glass).
Sheet expressions: amazed gasp, lecturing with one finger up, guilty (he broke something).
```

### BAD POSTS
```
CHARACTER CARD: bad/eliot
Name: Eliot (pair: Elle, your ex)
Look: the most beautiful boy among the bad posts: thick dark charcoal hair in loose waves, pale grey-blue eyes with long lashes, sharp cheekbones, a small mole beside his mouth, a gentle half-smile.
Body type: tall and slender, elegant hands.
Signature outfit and colours: a long grey wool coat over a black turtleneck, slim grey trousers, a soft grey scarf (your scarf), silver rings, an acoustic guitar on his back.
Personality: your ex who has just written a song about someone new. Kind, calm and glowing, and somehow that is worse.
How flirty: teasing (a soft look that lasts one second too long).
Sheet expressions: heartbreaking half-smile, laughing at someone else's joke, a look of pity.
```
```
CHARACTER CARD: bad/trent
Name: Trent (pair: Tiffani, ads)
Look: a late-night TV salesman: shiny jet-black hair slicked back like plastic with silver temples, an orange-ish fake tan, very white oversized teeth, one sparkling tooth, a thin moustache.
Body type: average height with padded shoulders and a small belly.
Signature outfit and colours: a shiny silver-grey double-breasted suit, a loud grey patterned tie, a big fake gold watch, pointed shoes, a wireless headset.
Personality: a used-car-and-miracle-mop salesman who has never told the truth, shakes your hand for too long and always has one more thing to throw in.
How flirty: not flirty: salesy (finger guns).
Sheet expressions: blinding grin, whispering a secret deal, sweating while still smiling.
```
```
CHARACTER CARD: bad/milo
Name: Milo (pair: Mimi, clickbait)
Look: an adult man in his mid twenties; a grey bowl cut, enormous round glasses that magnify his eyes, a long nose, a patchy moustache, a permanently dropped jaw.
Body type: very tall and gangly, all knees and elbows.
Signature outfit and colours: a shiny grey tracksuit zipped to the neck, one glove, a string of small cameras and a selfie stick across his back, slippers.
Personality: a conspiracy-video host who finds a shocking secret in everything, including toast, and gasps so hard he falls off his chair.
How flirty: not flirty: dramatic.
Sheet expressions: jaw on the floor, whispering a shocking secret, falling backwards in disbelief.
```
```
CHARACTER CARD: bad/rex
Name: Rex (pair: Roxy, rage bait)
Look: a dyed silver-grey mullet, tiny round dark sunglasses low on his nose, a smug grin with a toothpick, a thin chinstrap beard.
Body type: stocky with a puffed-up chest.
Signature outfit and colours: an oversized grey fake-fur coat over a grey string vest, black shiny tracksuit trousers, slides with socks, chunky silver chains, a loud portable speaker.
Personality: plays music out loud on the bus, says "just being honest" before every insult, takes two parking spaces and films himself doing it.
How flirty: smug-teasing (a slow look over the sunglasses).
Sheet expressions: smug grin over his sunglasses, fake innocent hands-up, laughing at his own joke.
```
