// Made by scripts/offer-art.ts: don't edit.
/** the object pack's parcel, and its shape (width / height) */
export const PARCEL: number = require('../../assets/packs/parcel.webp');
export const PARCEL_SHAPE = 1.0278;
/** the same one open (its tape off), its front alone, and the tape; how far down its front starts, and where the tape was (parts of it) */
export const PARCEL_OPEN: number = require('../../assets/packs/parcel-open.webp');
export const PARCEL_FRONT: number = require('../../assets/packs/parcel-front.webp');
export const PARCEL_TAPE: number = require('../../assets/packs/parcel-tape.webp');
export const PARCEL_LINE = 0.1627;
export const PARCEL_TAPE_AT = { x: 0.4045, y: 0.0176, w: 0.1958, h: 0.3298 };
/** the characters' faces, too blurred to know who */
export const BLURRED: number[] = [
  require('../../assets/characters/blur/freya.webp'),
  require('../../assets/characters/blur/finn.webp'),
  require('../../assets/characters/blur/kaede.webp'),
  require('../../assets/characters/blur/kenji.webp'),
  require('../../assets/characters/blur/rin.webp'),
  require('../../assets/characters/blur/ren.webp'),
  require('../../assets/characters/blur/nia.webp'),
  require('../../assets/characters/blur/niko.webp'),
  require('../../assets/characters/blur/hana.webp'),
  require('../../assets/characters/blur/haru.webp'),
  require('../../assets/characters/blur/yara.webp'),
  require('../../assets/characters/blur/yusuf.webp'),
  require('../../assets/characters/blur/pip.webp'),
  require('../../assets/characters/blur/percy.webp'),
  require('../../assets/characters/blur/sol.webp'),
  require('../../assets/characters/blur/silas.webp'),
  require('../../assets/characters/blur/mei.webp'),
  require('../../assets/characters/blur/ming.webp'),
  require('../../assets/characters/blur/bianca.webp'),
  require('../../assets/characters/blur/bruno.webp'),
  require('../../assets/characters/blur/lulu.webp'),
  require('../../assets/characters/blur/louis.webp'),
  require('../../assets/characters/blur/ama.webp'),
  require('../../assets/characters/blur/ato.webp'),
  require('../../assets/characters/blur/marisol.webp'),
  require('../../assets/characters/blur/mateo.webp'),
  require('../../assets/characters/blur/lena.webp'),
  require('../../assets/characters/blur/lars.webp'),
  require('../../assets/characters/blur/juno.webp'),
  require('../../assets/characters/blur/jude.webp'),
  require('../../assets/characters/blur/priya.webp'),
  require('../../assets/characters/blur/pranav.webp'),
];
/** a post of each character's, too blurred to know which */
export const BLURRED_POSTS: { who: string; art: number }[] = [
  { who: 'freya', art: require('../../assets/posts-blur/freya.webp') },
  { who: 'finn', art: require('../../assets/posts-blur/finn.webp') },
  { who: 'kaede', art: require('../../assets/posts-blur/kaede.webp') },
  { who: 'kenji', art: require('../../assets/posts-blur/kenji.webp') },
  { who: 'rin', art: require('../../assets/posts-blur/rin.webp') },
  { who: 'ren', art: require('../../assets/posts-blur/ren.webp') },
  { who: 'nia', art: require('../../assets/posts-blur/nia.webp') },
  { who: 'niko', art: require('../../assets/posts-blur/niko.webp') },
  { who: 'hana', art: require('../../assets/posts-blur/hana.webp') },
  { who: 'haru', art: require('../../assets/posts-blur/haru.webp') },
  { who: 'yara', art: require('../../assets/posts-blur/yara.webp') },
  { who: 'yusuf', art: require('../../assets/posts-blur/yusuf.webp') },
  { who: 'pip', art: require('../../assets/posts-blur/pip.webp') },
  { who: 'percy', art: require('../../assets/posts-blur/percy.webp') },
  { who: 'sol', art: require('../../assets/posts-blur/sol.webp') },
  { who: 'silas', art: require('../../assets/posts-blur/silas.webp') },
  { who: 'mei', art: require('../../assets/posts-blur/mei.webp') },
  { who: 'ming', art: require('../../assets/posts-blur/ming.webp') },
  { who: 'bianca', art: require('../../assets/posts-blur/bianca.webp') },
  { who: 'bruno', art: require('../../assets/posts-blur/bruno.webp') },
  { who: 'lulu', art: require('../../assets/posts-blur/lulu.webp') },
  { who: 'louis', art: require('../../assets/posts-blur/louis.webp') },
  { who: 'ama', art: require('../../assets/posts-blur/ama.webp') },
  { who: 'ato', art: require('../../assets/posts-blur/ato.webp') },
  { who: 'marisol', art: require('../../assets/posts-blur/marisol.webp') },
  { who: 'mateo', art: require('../../assets/posts-blur/mateo.webp') },
  { who: 'lena', art: require('../../assets/posts-blur/lena.webp') },
  { who: 'lars', art: require('../../assets/posts-blur/lars.webp') },
  { who: 'juno', art: require('../../assets/posts-blur/juno.webp') },
  { who: 'jude', art: require('../../assets/posts-blur/jude.webp') },
  { who: 'priya', art: require('../../assets/posts-blur/priya.webp') },
  { who: 'pranav', art: require('../../assets/posts-blur/pranav.webp') },
];
