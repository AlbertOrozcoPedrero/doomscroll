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
  kaede: { type: 'fitness', girl: 'kaede', scenes: [
    'She is jogging along a riverside path at sunrise, earbuds in, determined smile, motion lines',
    'She is sitting on a gym bench doing a dumbbell bicep curl, sports bra and gym shorts, focused look, a big bright gym with windows behind her',
    'She is squatting on the gym floor between sets, resting her arms on her knees, black tank top, loose cargo pants and sneakers, thoughtful look',
    'She is holding a yoga warrior pose on a mat in a bright studio full of plants, leggings and a fitted top, calm smile',
    'She is mid-jump shooting a basketball on an outdoor court, jersey and shorts, ponytail flying',
    'She is jumping to spike a volleyball in a beach volleyball match, athletic two-piece sports swimsuit, sand flying, net and sea behind her',
    'She is punching a heavy bag in a boxing gym, boxing gloves and hand wraps, tank top and shorts, fierce grin',
    'She is riding a road bike down a winding road through green hills, cycling jersey and helmet, wind in her hair',
    'She is serving in a tennis match on a green hard court, tennis dress and visor, ball tossed high',
    'She is climbing a colourful bouldering wall, chalk on her hands, looking up at the next hold, leggings and tank top',
    'She is resting at the edge of a swimming pool after a lap, one-piece competition swimsuit, swim cap and goggles pushed up, laughing',
    'She is kicking a football on a grass pitch at golden hour, team jersey, shorts and shin guards, grass flying',
    'She is lifting a barbell in a deadlift, chalk dust in the air, gym shorts and fitted tee, gritted-teeth effort',
  ] },
  freya: { type: 'fitness', girl: 'freya', scenes: [
    'Mirror selfie seen from slightly above: she holds her phone up in the gym mirror and winks, green sports bra and leggings, racks of dumbbells behind her.',
    'Seen from behind at a squat rack, a barbell across her shoulders; she looks back over her shoulder at the camera with a smirk. Camera at shoulder height.',
    'Low-angle hero shot: she stands with chalky fists raised after a deadlift personal record, a loaded barbell at her feet, gym lights blazing above.',
    'Close-up portrait: sweaty after a workout, sipping a green protein shake through a straw, giving the viewer a sly sideways look, soft bokeh gym behind.',
    'Top-down view from above a bench: she lies on the bench press gripping the bar, blowing a loose strand of hair off her face; a spotter\'s hands hover over the bar.',
    'Wide shot: she is small in a huge dark gym lit by green neon strips, mid kettlebell swing, long shadows on the floor.',
    'Candid shot, as if a friend filmed it: she laughs at the cable machine while a gym friend beside her (another young woman, out of focus) pulls a silly face.',
    'Side profile with strong rim light: she slams battle ropes, the ropes a blur of motion, hair whipping, fierce focus.',
    'Selfie from above in the locker room: sitting on the bench after training in a half-zipped green hoodie, flashing a peace sign, tired but pleased.',
    'Dutch angle (tilted camera), mid-air: she jumps onto a tall plyo box, knees up, big grin, chalk dust floating.',
    'Eye-level at home: meal prep in her kitchen, apron over her sports top, tasting from a wooden spoon and winking, rows of green vegetables and lunch boxes.',
    'Over-the-shoulder shot: from behind her as she flexes a bicep for a progress pic in the mirror, her face and smirk seen in the reflection.',
    'Three-quarter view at golden hour: she leans against the gym\'s big window, headphones around her neck, blowing a kiss toward the camera, city behind her.',
  ] },

  // scenes to come: yoga, pilates, aerial silks, karate / kendo, climbing, stretching, tai chi in the park, ballet barre
  rin: { type: 'fitness', girl: 'rin', scenes: [] },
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

const fileFor = (id: string, set: ArtSet, i: number) => path.join(OUT, set.type, set.girl ? `${set.girl}-${i + 1}.jpg` : `${i + 1}.jpg`);

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const flag = (name: string) => process.argv.includes(`--${name}`);

const IMG = /\.(jpe?g|png|webp)$/i;

function writeRegistry() {
  const lines: string[] = [];
  for (const type of [...new Set(Object.values(SETS).map((x) => x.type))]) {
    const dir = path.join(OUT, type);
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => IMG.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : [];
    if (files.length) lines.push(`  ${type}: [\n${files.map((f) => `    require('../../assets/posts/${type}/${f}'),`).join('\n')}\n  ],`);
  }
  const body = `// Made by scripts/post-art.ts (--index). Don't edit by hand.
import { TypeId } from '../game/types';

/** Background pictures per category (assets/posts/<category>/); a category not listed keeps its gradient. */
export const POST_ART: Partial<Record<TypeId, number[]>> = {${lines.length ? `\n${lines.join('\n')}\n` : ''}};
`;
  fs.writeFileSync(REGISTRY, body);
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
  if (sheet) return console.log(sheetFor(sheet, Object.values(SETS).find((x) => x.girl === sheet)!.type));
  if (flag('prompts')) {
    for (const [id, x] of sets) x.scenes.forEach((s, i) => console.log(`\n# ${path.relative(OUT, fileFor(id, x, i))}\n${promptFor(x, s)}`));
    return;
  }
  if (!flag('index')) {
    const jobs = sets.flatMap(([id, x]) => x.scenes.map((s, i) => ({ file: fileFor(id, x, i), prompt: promptFor(x, s) })));
    const todo = jobs.filter((j) => flag('redo') || !fs.existsSync(j.file));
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
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
