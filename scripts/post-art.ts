/**
 * Anime post art: one background picture per post, drawn in its category's colours.
 *
 *   npx tsx scripts/post-art.ts                    generate every missing picture (needs OPENAI_API_KEY)
 *   npx tsx scripts/post-art.ts --only=fitness     one category (or one girl: --only=freya)
 *   npx tsx scripts/post-art.ts --sheet=freya      a girl's character sheet prompt (the first message of her ChatGPT chat)
 *   npx tsx scripts/post-art.ts --redo             generate again even if the file exists
 *   npx tsx scripts/post-art.ts --model=gpt-image-1 --quality=medium
 *   npx tsx scripts/post-art.ts --prompts          print the prompts (to paste into ChatGPT by hand)
 *   npx tsx scripts/post-art.ts --index            only rebuild the registry from what's in assets/posts
 *
 * Pictures go to assets/posts/<category>/<n>.jpg, or <category>/<girl>-<n>.jpg for a girl (portrait, 2:3). Made by hand in ChatGPT? Save them there under
 * any name (.jpg / .png / .webp) and run --index. The registry (src/components/postArt.generated.ts) lists what's
 * there; a category with no pictures keeps the plain gradient.
 *
 * Every character is an adult. The default tone is wholesome; a girl's `tone` may allow a little flirting, never explicit.
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets/posts');
const REGISTRY = path.join(ROOT, 'src/components/postArt.generated.ts');
/** the same list as picture ids (<girl>-<n>), for the game itself (which picture a post shows, whose post it is) */
const CATALOG = path.join(ROOT, 'src/game/artIds.generated.ts');

/** The category's colours (content.ts → colors), said in words so the model keeps to them */
const PALETTE: Record<string, string> = {
  pets: 'warm orange and tangerine (#ffa24d to #e8590c) dominate the whole picture: orange light, orange background, orange accents',
  fitness: 'fresh green and emerald (#5ee07a to #139a5f) dominate the whole picture: green light, green background, green accents',
  food: 'raspberry pink and crimson (#ff6b8a to #c2185b) dominate the whole picture: pink light, pink background, pink accents',
  travel: 'sky blue and cobalt (#5aa9ff to #2b59d9) dominate the whole picture: blue light, blue background, blue accents',
};

/**
 * The girls: recurring original characters, each with her own look, personality and activities.
 * Their pictures are <category>/<id>-<n>.jpg. In ChatGPT, start a new chat per girl with her --sheet prompt,
 * then each scene ("same character as the sheet") so she stays the same from picture to picture.
 */
interface Girl {
  name: string;
  /** what she looks like, every time */
  look: string;
  personality: string;
  /** how far the pictures may go (default: wholesome) */
  tone?: string;
  /** the three face close-ups on her sheet (default: smirk, laugh, wink) */
  expressions?: string;
  /** her category, when she has no set here (the pet girls: their scenes are in the prompt doc) */
  category?: string;
}

export const GIRLS: Record<string, Girl> = {
  kaede: {
    name: 'Kaede',
    look: 'an adult woman in her early twenties with brown hair in a high ponytail, brown eyes, light freckles and a green sweatband',
    personality: 'loud, competitive team captain who always demands a rematch; ball sports and running',
  },
  freya: {
    name: 'Freya',
    look:
      'an adult woman in her mid twenties with long blonde hair (usually a messy high bun with loose strands, sometimes a braid), bright blue eyes, a small beauty mark under her left eye, a confident smirk and an athletic, toned build; signature outfit: green sports bra or crop top, black high-waist leggings, white sneakers, a green scrunchie',
    personality: 'a confident gym rat who loves mirror selfies, chases PRs, always has a protein shaker and knows people watch her lift',
    tone: 'Playful, confident and a little flirty (winks, smirks, teasing looks) in stylish gym wear, but tasteful: never explicit, no nudity, normal athletic proportions, and the camera never dwells on her body.',
  },
  rin: {
    name: 'Rin',
    // a different body from Freya on purpose: every girl gets her own build
    look:
      'an adult woman in her mid twenties with a sleek black bob and straight bangs, calm grey eyes and a deadpan expression that sometimes breaks into a tiny proud smile; a slim, lean, flexible dancer\'s build with a small, flat chest (clearly smaller than a curvy gym-girl figure); signature outfit: a fitted green long-sleeve top or modest green sports top, dark green leggings, barefoot or split-toe shoes',
    personality: 'zen and quiet, a little mysterious; drinks tea after training and stays calm while everyone else screams',
    expressions: 'calm and neutral, a tiny proud smile, fierce focus',
    tone: 'Calm, elegant and a little mysterious; tasteful, never explicit, no nudity, a slim build with a small chest, and the camera never dwells on her body.',
  },
  nia: {
    name: 'Nia',
    look:
      'an adult woman in her mid twenties with tanned skin, curly dark-red hair, amber eyes, sunglasses pushed up on her head, a green bandana, freckled shoulders and a few scrapes on her knees; tall and wiry with long legs, an endurance build; signature outfit: a green windbreaker or tank top, cargo shorts, trail shoes',
    personality: 'chaotic and fearless outdoors girl who says "trust me" right before you get lost; always sunburned, always laughing',
    expressions: 'wild laugh, cheeky "trust me" grin, exhausted but happy',
    tone: 'Playful, sunny and a little cheeky; sporty and tasteful, never explicit, and the camera never dwells on her body.',
  },
  // the pet girls (their full cards, animals and scenes: scripts/post-art-prompt.md "PETS")
  hana: {
    name: 'Hana',
    category: 'pets',
    look: 'an adult woman in her twenties with long soft ash-pink waves, sleepy hazel eyes behind round glasses and a cat-shaped hairclip; petite and soft, a round, cosy figure; signature outfit: an oversized orange knit cardigan, shorts, fluffy socks; her two cats Mochi (a chunky orange tabby) and Sumi (a sleek black cat with yellow eyes)',
    personality: 'sleepy homebody who talks to her cats more than to people and naps wherever they land on her',
    expressions: 'sleepy smile, laughing, mock-offended',
    tone: 'A little flirty (a slow, sleepy smile; peeking over her mug); tasteful, never explicit. Animals have natural animal eyes.',
  },
  sol: {
    name: 'Sol',
    category: 'pets',
    look: 'an adult woman in her twenties with dark skin, long box braids tied up with orange ribbons, warm brown eyes and big dimples; tall and strong, curvy; a dog trainer: orange trainer hoodie or tank top, joggers, sneakers, a treat pouch, a whistle and clicker on an orange lanyard, and for protection training a full padded orange bite suit; the dogs she trains (puppies, young dogs, protection dogs) and her own very lazy chubby Corgi, Taco',
    personality: 'a calm, confident dog whisperer: any dog listens to her after one look, except her own lazy Corgi',
    expressions: 'confident smirk, big laugh, exasperated (at Taco)',
    tone: 'Playful-flirty (winks, a smug "told you so" smile, "wanna learn a trick?"); tasteful, never explicit. Dogs drawn in the same anime style as her (not realistic), with simple dog eyes, never big human-style anime eyes.',
  },
  yara: {
    name: 'Yara',
    category: 'pets',
    look: 'an adult woman in her twenties with light brown skin, semi-long black hair with purple tips, dark eyes and a small nose stud; medium build, a slim, soft figure; signature outfit: an orange oversized sweater or overalls, a hoodie with big pockets, cosy socks; her guinea pigs Churro and Mocha, rats Pepper and Ghost, and Duchess the chinchilla',
    personality: 'gentle and nerdy; builds elaborate cardboard castles for her pets and gives them dramatic voices',
    expressions: 'shy smile, giggling, gasping in delight',
    tone: 'A little flirty (a shy smile, hiding behind a guinea pig); tasteful, never explicit. Animals have natural animal eyes.',
  },
  pip: {
    name: 'Pip',
    category: 'pets',
    look: 'an adult woman in her twenties with short platinum hair in two little braids, big green eyes, a sunburnt nose and a feather tucked behind one ear; short and compact, petite; signature outfit: orange dungarees over a striped tee, a cardigan with seed crumbs in the pockets; her lovebirds Mango and Kiwi (peach-faced) and Lima (blue)',
    personality: 'cheerful chatterbox who whistles back at her birds all day; her hair is their favourite nest',
    expressions: 'whistling, giggling, surprised',
    tone: 'Barely flirty (wholesome, goofy); tasteful. Birds have natural bird eyes, never anime eyes.',
  },
  // the food girls (full cards and scenes: scripts/post-art-prompt.md "FOOD")
  mei: {
    name: 'Mei',
    category: 'food',
    look: 'an adult woman in her twenties, a goth girl: pale skin, long straight jet-black hair with a hot-pink underlayer in two high pigtails tied with black ribbons, sharp dark eyes with heavy winged eyeliner, dark berry lipstick, a tiny silver bat ear cuff, black nail polish; slim but curvy, a narrow waist and soft hourglass curves on a slender frame; signature outfit: a black lace-trimmed crop top or corset-style top, an oversized black bomber jacket with a hot-pink lining, a black pleated skirt with fishnet tights, chunky platform boots, a spiked choker; always under pink neon light',
    personality: 'a gloomy-looking goth street-food hunter who only goes out after dark, knows every night market by heart, eats the spiciest thing on the menu without blinking and rates everything out of 10 in a bored voice, but melts at the first good bite',
    expressions: 'bored deadpan stare, slow sly smirk, melting blissful first bite',
    tone: 'Playful-flirty (a slow smirk over her chopsticks, holding a dumpling up to your mouth); tasteful, never explicit, never composed around her chest or backside.',
  },
  bianca: {
    name: 'Bianca',
    category: 'food',
    look: 'an adult woman in her twenties with olive skin, dark wavy hair in a messy bun under a pink bandana, warm brown eyes, a beauty mark by her lip and a clean face (no flour on her cheeks); tall and slim, a slender, willowy figure with narrow shoulders and hips, strong hands; signature outfit: a pink gingham apron over a white top, rolled sleeves, a little gold leaf necklace, a wooden spoon in her pocket',
    personality: 'a dramatic home cook who sings opera while kneading, feeds everyone until they beg her to stop, and is offended by pineapple on pizza',
    expressions: 'singing with her eyes closed, mock outrage, warm laugh',
    tone: 'Playful-flirty (a wink over the wooden spoon, blowing a kiss to the pizza); tasteful, never explicit, never composed around her chest or backside.',
  },
  lulu: {
    name: 'Lulu',
    category: 'food',
    look: 'clearly an adult woman in her mid twenties with a strawberry-pink bob with a little fringe, freckles across her nose, big hazel eyes and a cherry hairclip; petite and slim; signature outfit: a pastel-pink cardigan over a white blouse, high-waisted jeans, a tiny camera on a strap',
    personality: 'a dessert café hunter who must photograph every cake before she eats it, gets frosting on her nose every time and has a list of 300 cafés to try',
    expressions: 'starry-eyed at a cake, frosting on her nose and embarrassed, giggling',
    tone: 'A little flirty (a sweet smile with frosting on her nose, sharing a spoon); tasteful.',
  },
  ama: {
    name: 'Ama',
    category: 'food',
    look: 'an adult woman in her late twenties, strikingly beautiful (one of the most attractive girls in the game), with deep brown skin, a big, voluminous natural afro, warm amber eyes with a flick of gold eyeliner, glossy rose lips, a tiny gold nose stud; tall and slim with soft curves, a narrow waist and long legs, graceful hands; signature outfit: a pink silk shirt with the sleeves rolled up and the top buttons open under a fitted black waistcoat, black high-waisted trousers; for nights out a pink satin slip dress or a backless pink dress; a thin gold necklace with a cocktail-pick charm, a silver cocktail shaker',
    personality: 'a cocktail girl who invents a new drink every weekend, knows the perfect snack for every glass, hops between rooftop bars and speakeasies, and garnishes everything, even your water',
    expressions: 'slow confident wink, sipping with a smile over the rim, laughing with her head thrown back',
    tone: 'Very flirty (sliding a drink across the bar to you, a wink over the rim of her glass, a look back over her bare shoulder); a few pictures may be composed around her neckline or her back (user rule 2026-12-19, her only); still tasteful: no nudity, nothing explicit.',
  },
  lena: {
    name: 'Lena',
    category: 'travel',
    look: 'an adult woman in her twenties with long ash-brown hair in a thick side braid, grey-blue eyes, wind-pink cheeks and a small silver compass on a cord; tall and broad-shouldered, strong legs; signature outfit: a blue down jacket or fleece, hiking trousers, worn leather boots, a big backpack with a blue bedroll',
    personality: 'quiet mountain girl who hikes before sunrise, packs too much chocolate and talks to the mountains',
    expressions: 'quiet smile, awe-struck, laughing in the wind',
    tone: 'Barely flirty (a shy smile from inside her hood); tasteful.',
  },
  marisol: {
    name: 'Marisol',
    category: 'travel',
    look: 'an adult woman in her twenties with sun-kissed tan skin, long glossy dark curls, honey-brown eyes with long lashes, a confident full-lipped smile, small gold hoops and a gold shell anklet; the most attractive girl in the game, glamorous swimwear-model looks; curvy hourglass, soft and toned; signature outfit: blue bikinis and swimsuits, sometimes a sheer white shirt or blue sarong over them, big sunglasses, a straw hat',
    personality: 'a confident, magnetic island hopper who knows she is the best-looking person on every beach and is always first in the water',
    expressions: 'sultry half-smile, wink, splash laugh',
    tone: 'Very flirty, the most flirty girl in the game (winks, blowing kisses, swimwear-model poses), mostly in swimwear; tasteful, never explicit, never composed around her chest or backside.',
  },
  juno: {
    name: 'Juno',
    category: 'travel',
    look: 'an adult woman in her twenties with chin-length silver-blue hair with a side part, round sunglasses pushed up, sharp brown eyes and a tiny star tattoo on her wrist; slim and long-legged; signature outfit: a cropped blue denim jacket, white tee, black jeans, white sneakers, a film camera',
    personality: 'big-city photographer who walks 30,000 steps a day, knows every rooftop and always finds the secret spot for the view',
    expressions: 'sly smile, wide-eyed wonder, laughing on the run',
    tone: 'A little flirty (a sly smile behind her camera, peace sign); tasteful.',
  },
  priya: {
    name: 'Priya',
    category: 'travel',
    look: 'an adult woman in her twenties with warm brown skin, a long thick black braid down to her waist, big dark eyes, small gold earrings and a blue silk scarf; medium height, a soft, rounded figure; signature outfit: a loose blue linen shirt, khaki trousers, a wide-brim hat, a battered sketch notebook',
    personality: 'history nerd who reads the guidebook on the plane, gets lost on purpose and sketches every wonder she sees',
    expressions: 'amazed gasp, focused sketching, delighted laugh',
    tone: 'A little flirty (a playful look over her notebook); tasteful.',
  },
};

interface ArtSet {
  type: string;
  girl?: keyof typeof GIRLS;
  /** girls' scenes are whole sentences with their camera; the others read "she is <scene>" */
  scenes: string[];
}

const SETS: Record<string, ArtSet> = {
  pets: { type: 'pets', scenes: [
    'sitting cross-legged on a cozy sofa, laughing while an orange tabby cat headbutts her cheek',
    'walking a happy corgi on a leash through an autumn park, leaves swirling',
    'lying on her bedroom floor holding up a tiny hamster, delighted, the hamster eating a seed',
    'at her desk with a sleepy cat sprawled across her keyboard and notebook, giving a tired smile',
  ] },
  // new set (2026-12-15/16; her old first set was removed; 03 and 04 redone)
  kaede: { type: 'fitness', girl: 'kaede', scenes: [
    'Low-angle hero shot, camera low on the court: on an outdoor basketball court she leaps for a dunk attempt, ball raised toward the hoop, ponytail flying, a huge determined grin.',
    'Dutch angle, mid-motion: a beach volleyball match, she is mid-air spiking the ball over the net in a green sporty two-piece kit, sand spraying, a teammate diving behind.',
    'Three-quarter front view at eye level, framed from the knees up: on a green tennis court she tosses the ball high for a serve, racket cocked, cocky grin, green polo and shorts.',
    'Wide establishing shot from the front: in a packed emerald stadium at dusk she stands behind the ball for a free kick, staring down the wall of defenders with a cocky grin.',
    'Seen from behind, looking back over her shoulder: in a green-lit badminton hall she stands ready to serve, racket raised, with a cocky grin and a wink.',
    'Detail shot: a softball bat and ball sharp in front, the ball leaving the bat in a puff of dust; she is mid-swing behind them, softly blurred.',
    'Candid, as if a friend filmed it: dodgeball chaos in a green gym, she ducks a flying ball and laughs while a teammate behind her gets hit.',
    "Top-down bird's-eye view: crouched in the starting blocks on a green track, looking up at the camera with a cocky grin.",
    "POV inside the team huddle: hands stacked at the bottom of the frame, hers on top, shouting a pep talk at the viewer.",
    'Unusual light, a rainy night under green floodlights: she argues nose to nose with the referee, who holds up a yellow card.',
    'Extreme close-up, framed low: furious in an ice bath after the game, teeth chattering, steam and ice.',
    "Selfie from above: lifting the trophy on the pitch, laughing, the team cheering behind her in green confetti.",
    'Reflection: in the locker-room mirror she points at the camera with a cocky grin, challenging the viewer to a one-on-one.',
    // 14-20 added 2026-12-20
    "Detail shot: a hockey puck sharp in the foreground on the ice, ice shavings flying; Kaede softly blurred behind in a green hockey jersey and helmet winding up a slapshot, cocky grin.",
    "Wide establishing shot: a huge empty stadium at night under green floodlights; Kaede alone and small on the pitch, sprinting a drill between cones, her breath fogging.",
    "Selfie from above: on the team bus to an away game, Kaede with a green stripe of face paint on each cheek, shouting into the phone, her teammates behind her singing and banging the seats.",
    "Dutch angle, mid-motion: indoor volleyball, Kaede diving full-length across a green court to dig the ball an inch above the floor, knee pads, teammates gasping behind.",
    "Side profile with strong rim light at dusk: Kaede on a pitcher's mound winding up a fastball, green cap, the sky glowing green-gold behind her, stadium lights coming on.",
    "POV: on an outdoor court Kaede tosses a basketball straight toward the viewer, the ball close to the camera, her cocky grin and pointing finger behind it, green chain-link fence and trees behind.",
    "Extreme close-up, framed a little low: Kaede after a rugby match in the rain, cheeks smeared with mud, a huge victorious grin, green jersey collar, stadium lights blurred behind.",
  ] },
  // 01-11 redone 2026-12-16 with the headroom rule
  freya: { type: 'fitness', girl: 'freya', scenes: [
    'Mirror selfie seen from slightly above: she holds her phone up in the gym mirror and winks, green sports bra and leggings, racks of dumbbells behind her.',
    'Three-quarter front view at a squat rack, camera a few metres back: a barbell across her shoulders, mid-squat, smirking at the camera.',
    'Low-angle hero shot: she stands with chalky fists raised after a deadlift personal record, a loaded barbell at her feet, gym lights blazing above.',
    'Close-up portrait: sweaty after a workout, sipping a green protein shake through a straw, giving the viewer a sly sideways look, soft bokeh gym behind.',
    'Side view at eye level: she sits on the end of a weight bench between sets, towel round her neck, blowing a loose strand of hair off her face.',
    'Wide shot: she is small in a huge dark gym lit by green neon strips, mid kettlebell swing, long shadows on the floor.',
    'Candid shot, as if a friend filmed it: she laughs at the cable machine while a gym friend beside her (another young woman, out of focus) pulls a silly face.',
    'Side profile with strong rim light: she slams battle ropes, the ropes a blur of motion, hair whipping, fierce focus.',
    'Selfie from above in the locker room: sitting on the bench after training in a half-zipped green hoodie, flashing a peace sign, tired but pleased.',
    'Dutch angle (tilted camera), mid-air: she jumps onto a tall plyo box, knees up, big grin, chalk dust floating.',
    'Eye-level at home: meal prep in her kitchen, apron over her sports top, tasting from a wooden spoon and winking, rows of green vegetables and lunch boxes.',
    'Over-the-shoulder shot: from behind her as she flexes a bicep for a progress pic in the mirror, her face and smirk seen in the reflection.',
    'Three-quarter view at golden hour: she leans against the gym\'s big window, headphones around her neck, blowing a kiss toward the camera, city behind her.',
    // 14-20 added 2026-12-20
    "Detail shot: a green-taped barbell loaded with plates sharp in the foreground, chalk dust floating; Freya softly blurred behind it, tightening her green lifting belt with a smirk.",
    "Top-down / bird's-eye view: Freya sitting on the gym floor in a wide straddle stretch, reaching toward one foot, looking up at the camera with a wink, dumbbells, a shaker and a foam roller around her on the green rubber floor.",
    "Unusual light: rain at night, three-quarter view: Freya jogging down a city street in a cropped green windbreaker and leggings, earbuds in, green neon signs reflected in the wet pavement, rain streaks, a confident grin.",
    "POV: the viewer sits on a gym bench; Freya stands in front of them holding out her phone toward the viewer to show the video of her new PR, one hand on her hip, smug grin, gym racks behind her.",
    "Wide establishing shot: an outdoor calisthenics park at sunrise, green trees and a city skyline behind; Freya small in the frame, mid pull-up on a high bar, a green towel on the bench below.",
    "Candid \"a friend filmed it\" moment: in a green-lit boxing gym Freya throws a big punch into focus mitts held by a burly older coach who flinches comically; she grins, green boxing gloves, hair flying.",
    "Extreme close-up on her face, framed a little low: mid-set, a drop of sweat on her temple, biting her lip in focus, headphones around her neck, green gym light on her skin, bright blue eyes locked on the camera.",
  ] },

  nia: { type: 'fitness', girl: 'nia', scenes: [
    'Dutch angle, mid-motion: she surfs inside a curling emerald wave, crouched low on a green board, one hand trailing in the water, wild laugh.',
    'Wide establishing shot: she is small on a steep grassy ridge, trail running down toward a huge green valley with misty peaks.',
    'Low-angle hero shot from further back, her face in the middle third: she rides a green mountain bike over a muddy forest jump, mud flying.',
    "Top-down bird's-eye view: she paddles a green kayak through white-water rapids in a narrow mossy gorge, laughing up at the sky.",
    'Candid, as if a friend filmed it: she drops into a green skate bowl about to wipe out, laughing, a friend in the foreground gasping.',
    'Reflection: she floats up to her shoulders in a glassy mountain lake in a sporty green swimsuit, her laughing face mirrored in the water.',
    'From behind, looking back over her shoulder: a gigantic green backpack with a ukulele dangling, a cheeky "trust me" grin, pointing at a fork in the trail.',
    "POV at a marathon water station: the viewer's hand holds out a cup, she grabs it mid-run in a green dinosaur costume, laughing.",
    'Side profile with rim light at golden hour: she leaps off a mossy sea cliff into an emerald cove, arms spread, curls flying.',
    'Unusual light, night: by a campfire in a pine forest she laughs at a marshmallow that just caught fire, a green tent behind her.',
    "Selfie from above: clipped to a via ferrata cable on a mossy cliff, a cheeky grin into the phone, the valley far below.",
    'Detail shot: a green snowboard spraying powder toward the camera, she carves the turn behind it, laughing.',
    'Extreme close-up, framed low: collapsed in the grass after a race, exhausted but happy, a finisher medal on her cheek.',
    // 14-20 added 2026-12-20
    "Unusual light: golden hour, three-quarter view: Nia running off a green hilltop as her paraglider wing fills with air behind her, harness straps, a wild laugh, valleys below.",
    "Low-angle hero shot, her face in the middle third: Nia sliding down a natural rock waterslide in a mossy canyon into an emerald pool, arms up, splashing, a sporty green one-piece swimsuit and helmet.",
    "Top-down / bird's-eye view: Nia standing on a green paddleboard on a crystal-clear emerald lake, rocks visible under the water, laughing up at the camera, sunglasses on her head.",
    "Candid \"a friend filmed it\" moment: at a forest trail junction Nia holds a paper map upside down with a confident \"trust me\" grin while a friend behind her facepalms, green trail signs (no text) and ferns around them.",
    "Selfie from above: at the finish of a muddy obstacle race, Nia covered in mud from head to toe, a huge grin, green race bib (no numbers), a cargo net and mud pit behind her.",
    "Wide establishing shot: a huge jungle waterfall cliff; Nia small, rappelling down the rope beside the falling water, green jungle everywhere, mist and a rainbow.",
    "Side profile with strong rim light: Nia running along a mountain ridge at dusk in silhouette against a green-gold sky, headlamp on, running vest, curls flying.",
  ] },

  rin: { type: 'fitness', girl: 'rin', scenes: [
    'Three-quarter view at sunrise: she sits cross-legged in a yoga pose on a rooftop mat, eyes calm, the city waking up behind her.',
    'Low-angle hero shot, camera low looking up: she hangs in green aerial silks high above a studio floor, one leg wrapped, graceful.',
    "Top-down bird's-eye view from high above: she sits upright on a pilates reformer in a bright studio, doing an arm series with the straps.",
    'Side profile with strong rim light: a karate kata in a wooden dojo, white gi with a green belt, a sharp punch extended.',
    'Dutch angle, mid-motion: kendo practice, green-tinted armour with her helmet under one arm, a fast shinai strike, an opponent blurred behind.',
    'Seen from behind, framed from the waist up: she clings to a green bouldering wall, chalky hands, looking back over her shoulder with a calm, knowing look.',
    'Candid, as if a friend filmed it: tai chi in a green park while a row of cheerful old men behind her copy her pose badly.',
    'Reflection: mostly seen in the ballet studio mirror as she stretches one leg along the barre, a modest green leotard and wrap skirt.',
    'Wide establishing shot: she is small in a huge empty green-lit gymnasium, holding a perfectly straight handstand.',
    'Extreme close-up, framed a little low: she meditates under a waterfall, eyes closed, water on her bangs, a hint of a proud smile.',
    'POV: after training she sits on a tatami mat and holds a steaming cup of matcha out to the viewer with both hands, a tiny proud smile.',
    'Detail shot: the green slackline and its ratchet sharp in the foreground; she balances on the line in the middle distance, arms out, softly blurred.',
    "Selfie from above, arm's-length phone: she sits in full front splits on a green mat, looking up at the phone, deadpan with a tiny proud smile.",
    // 14-20 added 2026-12-20
    "Unusual light: golden hour through tall wooden slats, three-quarter view: kyudo archery in a traditional range, Rin in a modest green-and-white archery uniform drawing a long bow, perfectly calm, the target far away on a green lawn.",
    "Wide establishing shot: dawn mist over a glassy green lake surrounded by forest; Rin small in the middle of it, rowing a slim single scull, ripples trailing behind.",
    "Candid \"a friend filmed it\" moment: after a hard class in a wooden dojo, a group of exhausted students lie sprawled on the green mats around her; Rin stands among them sipping tea, deadpan; one student weakly gives a thumbs up.",
    "Dutch angle, mid-motion: a high spinning kick into a green kick pad held by a training partner in a bright gym, her black bob swinging, fierce focus, motion lines.",
    "Reflection: Rin standing in tree pose on a flat stone at the edge of a still pond in a Japanese garden, her mirrored reflection in the green water, koi swimming through it, maple and pine above.",
    "Top-down / bird's-eye view: Rin sitting in lotus on a round green mat in a quiet tatami room, a teapot and two cups beside her, a ring of small candles, a tiny proud smile up at the camera.",
    "Low-angle hero shot, her face in the middle third: Rin standing on top of a tall concrete parkour wall in a green-lit city park at dusk, mid-stride, calm, trees and lamp posts above her.",
  ] },
  food: { type: 'food', scenes: [
    'slurping a huge bowl of ramen at a late-night noodle stand, steam rising, eyes sparkling',
    'baking in a cozy kitchen, pulling a tray of strawberry cupcakes from the oven, flour on her cheek',
    'at a night market holding a cheesy slice of pizza with a long cheese pull, amazed expression',
    'sitting at a sushi counter, chopsticks raised to a salmon nigiri, about to take a bite',
  ] },
  travel: { type: 'travel', scenes: [
    'with a big backpack on a mountain viewpoint, arms wide, a valley and lakes far below',
    'gazing out of a train window at the sea and coastline rushing by, chin on hand',
    'on a tropical beach pier at golden hour, sun hat, rolling suitcase beside her, waving',
    'in a busy old-town street holding a paper map upside down, confused but smiling, tower in the distance',
  ] },
};

const STYLE = [
  'Anime illustration, modern TV-anime key visual style, clean line art, cel shading, soft glow, highly polished.',
  'Vertical phone wallpaper composition (2:3); she is the centre and the main subject.',
  'No text, no letters, no logos, no watermark, no UI, no borders.',
  // the game's HUD and Seen/Like boxes cover the top ~19% of the screen (measured on a 393×852 phone: they end at 162 px)
  'Headroom: no head, hair, face or hands in the top 22% of the image; her head starts about a quarter of the way down. Never leave that band as a flat empty colour: fill it with background detail that fits the scene (ceiling lights, shelves, plants, posters, trees, clouds, buildings).',
].join(' ');
const ANYONE = 'An original character: an adult woman in her twenties, friendly and expressive, in an outfit suited to the activity.';
const WHOLESOME = 'Sporty and wholesome, never sexualized: no fanservice, no suggestive pose or camera angle, normal athletic proportions.';

const palette = (type: string) => `Colour palette: ${PALETTE[type]}; other colours only as small accents.`;

export function promptFor(set: ArtSet, scene: string) {
  const g = set.girl && GIRLS[set.girl];
  if (!g) return `${STYLE} ${ANYONE} ${WHOLESOME} Scene: she is ${scene}. ${palette(set.type)}`;
  return `${STYLE} The character is ${g.name}, the same character as in the character sheet: ${g.look}. Personality: ${g.personality}. ${g.tone ?? WHOLESOME} Scene: ${scene} ${palette(set.type)}`;
}

/** The first prompt of a girl's chat: her reference sheet */
export function sheetFor(id: string, type: string) {
  const g = GIRLS[id];
  return `Anime character reference sheet, modern TV-anime style, clean line art, cel shading, plain light background. An original character named ${g.name}: ${g.look}. Personality: ${g.personality}. Show a full-body front view, a back view, and three face close-ups (${g.expressions ?? 'smirk, laugh, wink'}). ${g.tone ?? WHOLESOME} No text. ${palette(type)}`;
}

/** a picture is made when it's there in any format (shrink-art.ts turns them into .avif) */
const made = (file: string) => ['.jpg', '.png', '.webp', '.avif'].some((ext) => fs.existsSync(file.replace(/\.jpg$/, ext)));
const fileFor = (id: string, set: ArtSet, i: number) => path.join(OUT, set.type, set.girl ? `${set.girl}-${i + 1}.jpg` : `${i + 1}.jpg`);

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const flag = (name: string) => process.argv.includes(`--${name}`);

const IMG = /\.(jpe?g|png|webp|avif)$/i;

function writeRegistry() {
  const lines: string[] = [];
  const idLines: string[] = [];
  const picLines: string[] = [];
  // each girl's pictures (<girl>-<n>.jpg), wherever they are: her selfies in the shop's gift chat
  const byGirl: Record<string, string[]> = {};
  for (const type of [...new Set(Object.values(SETS).map((x) => x.type))]) {
    const dir = path.join(OUT, type);
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => IMG.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : [];
    if (files.length) lines.push(`  ${type}: [\n${files.map((f) => `    require('../../assets/posts/${type}/${f}'),`).join('\n')}\n  ],`);
    if (files.length) idLines.push(`  ${type}: [${files.map((f) => `'${f.replace(IMG, '')}'`).join(', ')}],`);
    for (const f of files) picLines.push(`  '${f.replace(IMG, '')}': require('../../assets/posts/${type}/${f}'),`);
    for (const f of files) {
      const girl = /^([a-z]+)-\d+\./.exec(f)?.[1];
      if (girl) (byGirl[girl] ??= []).push(`    require('../../assets/posts/${type}/${f}'),`);
    }
  }
  // the bad posts' characters (assets/posts/bad/<kind>/<who>-<n>): by id only, not in a category's pile or the girls' lists
  const badRoot = path.join(OUT, 'bad');
  const badKinds = fs.existsSync(badRoot) ? fs.readdirSync(badRoot).filter((k) => fs.statSync(path.join(badRoot, k)).isDirectory()).sort() : [];
  const badLines: string[] = [];
  for (const kind of badKinds) {
    const files = fs.readdirSync(path.join(badRoot, kind)).filter((f) => IMG.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    if (!files.length) continue;
    badLines.push(`  ${kind}: [${files.map((f) => `'${f.replace(IMG, '')}'`).join(', ')}],`);
    for (const f of files) picLines.push(`  '${f.replace(IMG, '')}': require('../../assets/posts/bad/${kind}/${f}'),`);
  }
  // the boys' (assets/posts/boys/<boy>-<n>): by id only, shown in place of their girl's same number (characters.ts feedPic)
  const boyDir = path.join(OUT, 'boys');
  const boyFiles = fs.existsSync(boyDir) ? fs.readdirSync(boyDir).filter((f) => IMG.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : [];
  for (const f of boyFiles) picLines.push(`  '${f.replace(IMG, '')}': require('../../assets/posts/boys/${f}'),`);
  const girlLines = Object.entries(byGirl).map(([g, reqs]) => `  ${g}: [\n${reqs.join('\n')}\n  ],`);
  const body = `// Made by scripts/post-art.ts (--index). Don't edit by hand.
import { TypeId } from '../game/types';

/** Background pictures per category (assets/posts/<category>/); a category not listed keeps its gradient. */
export const POST_ART: Partial<Record<TypeId, number[]>> = {${lines.length ? `\n${lines.join('\n')}\n` : ''}};

/** Each girl's pictures (<girl>-<n> in any category) */
export const GIRL_ART: Record<string, number[]> = {${girlLines.length ? `\n${girlLines.join('\n')}\n` : ''}};

/** Every picture by its id (<girl>-<n>, game/artIds.generated.ts) */
export const PICS: Record<string, number> = {${picLines.length ? `\n${picLines.join('\n')}\n` : ''}};
`;
  fs.writeFileSync(REGISTRY, body);
  fs.writeFileSync(
    CATALOG,
    `// Made by scripts/post-art.ts (--index). Don't edit by hand.
import type { BadKind } from './deck';
import { TypeId } from './types';

/** Each category's pictures by id (<girl>-<n>, assets/posts/<category>/), in the same order as POST_ART */
export const ART_IDS: Partial<Record<TypeId, string[]>> = {${idLines.length ? `\n${idLines.join('\n')}\n` : ''}};

/** Each bad post kind's pictures by id (<who>-<n>, assets/posts/bad/<kind>/: deck.ts BAD_POSTS[kind].who); a kind not listed has none yet */
export const BAD_PIC_IDS: Partial<Record<BadKind, string[]>> = {${badLines.length ? `\n${badLines.join('\n')}\n` : ''}};

/** The boys' pictures made so far (<boy>-<n>, assets/posts/boys/) */
export const BOY_PIC_IDS: string[] = [${boyFiles.map((f) => `'${f.replace(IMG, '')}'`).join(', ')}];
`,
  );
  console.log(`registry: ${lines.length} categories → ${path.relative(ROOT, REGISTRY)}`);
}

async function generate(prompt: string, file: string) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY is not set');
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: arg('model') ?? 'gpt-image-1',
      prompt,
      size: '1024x1536',
      quality: arg('quality') ?? 'medium',
      output_format: 'jpeg',
      output_compression: 82,
      n: 1,
    }),
  });
  const json: any = await res.json();
  if (!res.ok) throw new Error(`${res.status}: ${json?.error?.message ?? JSON.stringify(json)}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(json.data[0].b64_json, 'base64'));
}

async function main() {
  const only = arg('only');
  const sets = Object.entries(SETS).filter(([id, x]) => !only || id === only || x.type === only);
  const sheet = arg('sheet');
  if (sheet) return console.log(sheetFor(sheet, Object.values(SETS).find((x) => x.girl === sheet)?.type ?? GIRLS[sheet].category!));
  if (flag('prompts')) {
    for (const [id, x] of sets) x.scenes.forEach((s, i) => console.log(`\n# ${path.relative(OUT, fileFor(id, x, i))}\n${promptFor(x, s)}`));
    return;
  }
  if (!flag('index')) {
    const jobs = sets.flatMap(([id, x]) => x.scenes.map((s, i) => ({ file: fileFor(id, x, i), prompt: promptFor(x, s) })));
    const todo = jobs.filter((j) => flag('redo') || !made(j.file));
    console.log(`${todo.length} pictures to make`);
    // a few at a time: the API is slow (~20–60 s a picture) and rate limited
    for (let i = 0; i < todo.length; i += 4) {
      await Promise.all(
        todo.slice(i, i + 4).map(async (j) => {
          try {
            await generate(j.prompt, j.file);
            console.log(`✓ ${path.relative(ROOT, j.file)}`);
          } catch (e) {
            console.error(`✗ ${path.relative(ROOT, j.file)}: ${(e as Error).message}`);
          }
        }),
      );
    }
  }
  writeRegistry();
  if (!flag('index')) console.log('then shrink them for the app: npx tsx scripts/shrink-art.ts');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
