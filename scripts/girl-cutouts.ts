/**
 * The girls' full-body cut-outs (her face on her posts is cropped from it): each girl's front pose cut from her character sheet
 * (reports/post-art-sheets/<id>-sheet.jpg, local only), the sheet's flat green background made see-through,
 * a white sticker border baked around her, scaled down for the app:
 *
 *   npx tsx scripts/girl-cutouts.ts          → assets/girls/<id>.png
 *
 * The background is what's close to the sheet's corner colour and joined to the girl (a flood from a point on
 * her). Where her front pose touches her back view on the sheet, `maxX` cuts along her outline: nothing right of
 * it at that height is kept.
 */
import fs from 'fs';
import path from 'path';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const CanvasKitInit = require('canvaskit-wasm');

interface Girl {
  id: string;
  /** the front pose's box on the sheet */
  box: [x0: number, y0: number, x1: number, y1: number];
  /** a point on her (the flood starts there) */
  seed: [number, number];
  /** the rightmost column kept at height y (sheet pixels), where she touches her back view */
  maxX?: (y: number) => number;
  /** where green (the sheet's floor shadow, the glow between poses) counts as background too (sheet pixels) */
  greenBg?: (x: number, y: number) => boolean;
  /** a gradient background (stripes, glow): any light green is background, except inside `keep` */
  lightGreenBg?: { keep: [x0: number, y0: number, x1: number, y1: number]; floor?: number };
  /**
   * the background's colour is close to her skin and clothes (the orange pet sheets): the background is then
   * only what's joined to the box's edge (her outlines stop it), so nothing inside her outline is lost
   */
  fromEdge?: { key: number; holes?: [x: number, y: number, key?: number][] };
}

/** a line through (y, x) points: x at y */
const polyline = (pts: [number, number][]) => (y: number) => {
  for (let i = 1; i < pts.length; i++) {
    const [ya, xa] = pts[i - 1];
    const [yb, xb] = pts[i];
    if (y <= yb) return xa + ((xb - xa) * (y - ya)) / (yb - ya);
  }
  return pts[pts.length - 1][1];
};

const GIRLS: Girl[] = [
  {
    id: 'rin',
    box: [0, 20, 456, 1500],
    seed: [200, 350],
    greenBg: (_x, y) => y > 1380,
    // her right foot steps out past her back view's line: let it out at the bottom only
    maxX: (y) => (y < 1300 ? 392 : 452),
  },
  {
    id: 'kaede',
    box: [0, 30, 430, 1500],
    seed: [200, 400],
    greenBg: (x, y) => x > 345 && y > 470 && y < 880,
    // her right arm hangs in front of her back view: cut along the arm, then keep clear of the back view's legs
    // and shoe, and let her own right shoe out again at the bottom
    maxX: (y) => {
      if (y < 260) return 380;
      if (y < 820) return polyline([[260, 360], [360, 362], [460, 362], [560, 372], [640, 390], [700, 408], [752, 416], [768, 384], [820, 380]])(y);
      if (y < 1240) return 380;
      if (y < 1315) return 340;
      return 430;
    },
  },
  {
    id: 'freya',
    box: [0, 0, 400, 1470],
    seed: [200, 400],
    // her back view stands right next to her: her elbow, then (lower) the back view's shaker hand
    maxX: (y) => (y < 650 ? 392 : 372),
    // her shaker is see-through green: keep what's inside it
    lightGreenBg: { keep: [10, 670, 100, 850], floor: 1290 },
  },
  {
    id: 'nia',
    box: [0, 30, 480, 1470],
    seed: [180, 400],
    // her jacket's elbow comes close to her back view's sleeve; lower down, follow the gap between her right leg
    // and the back view's leg, then let her shoe out once it's past the back view's heel
    maxX: polyline([[0, 372], [1080, 372], [1100, 388], [1150, 400], [1250, 412], [1325, 418], [1372, 425], [1376, 440], [1430, 460], [1450, 480]]),
    // the soft shadow under her shoes
    greenBg: (_x, y) => y > 1380,
  },
  {
    id: 'hana',
    // the gap between her legs, the shadow by her socks
    fromEdge: { key: 30, holes: [[198, 860], [110, 938, 35]] },
    box: [40, 0, 410, 944],
    seed: [220, 450],
    // the cats sit right of her socks: nothing right of her sock line down there
    maxX: (y) => (y < 820 ? 410 : y < 905 ? 268 : 248),
  },
  {
    id: 'yara',
    fromEdge: { key: 30, holes: [[166, 1175], [160, 1450]] },
    // under the faces row; her back view stands right next to her
    box: [5, 334, 345, 1525],
    seed: [180, 700],
    maxX: () => 342,
  },
  {
    id: 'pip',
    fromEdge: { key: 30, holes: [[200, 1150], [210, 1460]] },
    box: [0, 25, 395, 1515],
    seed: [200, 600],
    // her cardigan's elbow comes close to her back view's sleeve
    maxX: () => 390,
  },
  {
    id: 'sol',
    // the sheet's background is a gradient (darker in the corner); the gap between her legs
    fromEdge: { key: 60, holes: [[191, 616]] },
    box: [0, 0, 345, 965],
    seed: [180, 500],
    // her back view stands right next to her
    maxX: () => 342,
  },
  {
    id: 'marisol',
    // a plain sky-blue sheet, far from her skin: any sky-coloured pixel is background (pockets in her curls too)
    box: [110, 0, 470, 1000],
    seed: [290, 500],
    maxX: () => 470,
  },
  {
    id: 'lena',
    // plain sky-blue sheet like Marisol's; her back view starts right of x 540
    box: [130, 0, 480, 1010],
    seed: [300, 500],
    maxX: () => 480,
  },
  {
    id: 'juno',
    // plain sky-blue sheet like Lena's; her front view ends at her right sneaker (x ~490), her back view starts at x ~575
    box: [110, 0, 520, 1000],
    seed: [320, 240],
    maxX: () => 520,
  },
  {
    id: 'priya',
    // sky-blue sheet, but her shirt is a deeper blue; her back view starts at x ~590
    box: [170, 0, 470, 950],
    seed: [290, 600],
    maxX: () => 470,
  },
  {
    id: 'mei',
    // light pink sheet close to her pale skin: only what's joined to the box's edge is background
    box: [120, 0, 460, 955],
    seed: [300, 350],
    fromEdge: { key: 38, holes: [[285, 700]] },
  },
  {
    id: 'bianca',
    // light pink sheet close to her white shirt and pink gingham: only what's joined to the box's edge is background;
    // the gap inside her bent arm (hand on hip) is the hole
    box: [40, 0, 495, 960],
    seed: [330, 500],
    fromEdge: { key: 38, holes: [[448, 345]] },
  },
  {
    id: 'lulu',
    // light pink sheet close to her pink cardigan: only what's joined to the box's edge is background;
    // her back view starts at x ~555; the gap between her legs (it pinches shut near the top; her red shirt showing through at its top stays) and the pockets in her hair's loose strands are the holes
    box: [175, 0, 470, 955],
    seed: [260, 600],
    fromEdge: { key: 38, holes: [[308, 700], [309, 530], [238, 70], [392, 75]] },
  },
  {
    id: 'ama',
    // hot pink sheet close to her pink shirt: only what's joined to the box's edge is background;
    // her back view starts at x ~580; the gaps between her arms and her body are the holes
    box: [140, 0, 460, 1020],
    seed: [250, 700],
    fromEdge: { key: 38, holes: [[228, 310], [408, 500]] },
  },
];

const ROOT = path.join(__dirname, '..');
const SHEETS = path.join(ROOT, 'reports/post-art-sheets');
const OUT = path.join(ROOT, 'assets/girls');
/** how close to the corner colour counts as background */
const KEY = 38;
/** the white border, in sheet pixels */
const BORDER = 7;
/** the file's width (the app draws them about 130 pt wide: 2x) */
const WIDTH = 280;

async function main() {
  const ck = await CanvasKitInit({ locateFile: (f: string) => path.join(ROOT, 'node_modules/canvaskit-wasm/bin', f) });
  fs.mkdirSync(OUT, { recursive: true });
  for (const g of GIRLS) {
    const file = path.join(SHEETS, `${g.id}-sheet.jpg`);
    if (!fs.existsSync(file)) {
      console.log(`skip ${g.id}: no ${file}`);
      continue;
    }
    const img = ck.MakeImageFromEncoded(fs.readFileSync(file));
    const W = img.width();
    const px: Uint8Array = img.readPixels(0, 0, { width: W, height: img.height(), colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB });
    const bg = [px[16], px[17], px[18]];
    const [x0, y0, x1, y1] = g.box;
    // room for the border all round
    const pad = BORDER + 2;
    const w = x1 - x0 + pad * 2;
    const h = y1 - y0 + pad * 2;
    const at = (x: number, y: number) => ((y + y0 - pad) * W + (x + x0 - pad)) * 4;
    const inSheet = (x: number, y: number) => x - pad >= 0 && y - pad >= 0 && x - pad < x1 - x0 && y - pad < y1 - y0;
    const dist = (i: number) => Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]);
    const allowed = (x: number, y: number) => inSheet(x, y) && (!g.maxX || x + x0 - pad <= g.maxX(y + y0 - pad));
    // green, or the pale yellow-green of the sheet's glow (skin is redder than it is green)
    const green = (i: number) => (px[i + 1] > px[i] + 12 && px[i + 1] > px[i + 2] + 10) || (px[i + 1] >= px[i] && px[i + 1] > px[i + 2] + 40);
    const isBg = (x: number, y: number) => {
      const i = at(x, y);
      const sx = x + x0 - pad;
      const sy = y + y0 - pad;
      if (g.lightGreenBg) {
        const [kx0, ky0, kx1, ky1] = g.lightGreenBg.keep;
        const inKeep = sx >= kx0 && sx <= kx1 && sy >= ky0 && sy <= ky1;
        if (!inKeep && px[i + 1] > 195 && px[i + 1] > px[i] + 25 && px[i + 1] > px[i + 2] + 25) return true;
        // her shadow on the floor: a mid green (the shoes' green bits are much darker)
        if (g.lightGreenBg.floor && sy > g.lightGreenBg.floor && px[i + 1] > 140 && px[i + 1] > px[i] + 60 && px[i + 1] > px[i + 2] + 40) return true;
      }
      return dist(i) <= KEY || (!!g.greenBg && g.greenBg(sx, sy) && green(i));
    };

    // with fromEdge: the background is what's background-coloured and joined to the box's edge
    let outside: Uint8Array | null = null;
    if (g.fromEdge) {
      const key = g.fromEdge.key;
      const out = new Uint8Array(w * h);
      const st: number[] = [];
      const like = (x: number, y: number) => !allowed(x, y) || dist(at(x, y)) <= key || (!!g.greenBg && g.greenBg(x + x0 - pad, y + y0 - pad));
      for (let x = 0; x < w; x++) for (const y of [0, h - 1]) st.push(y * w + x);
      for (let y = 0; y < h; y++) for (const x of [0, w - 1]) st.push(y * w + x);
      for (const p of st) out[p] = 1;
      while (st.length) {
        const p = st.pop()!;
        const x = p % w;
        const y = (p - x) / w;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (!out[q] && like(nx, ny)) {
            out[q] = 1;
            st.push(q);
          }
        }
      }
      // closed-in pockets of background (between her legs, her floor shadow): flood from these points through
      // what's close to the point's own colour
      for (const [hx, hy, hk = 40] of g.fromEdge.holes ?? []) {
        const sx0 = hx - x0 + pad;
        const sy0 = hy - y0 + pad;
        const ci = at(sx0, sy0);
        const col = [px[ci], px[ci + 1], px[ci + 2]];
        const near = (x: number, y: number) => {
          const i = at(x, y);
          return allowed(x, y) && Math.hypot(px[i] - col[0], px[i + 1] - col[1], px[i + 2] - col[2]) <= hk;
        };
        const hs = [sy0 * w + sx0];
        out[hs[0]] = 1;
        while (hs.length) {
          const p = hs.pop()!;
          const x = p % w;
          const y = (p - x) / w;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const q = ny * w + nx;
            if (!out[q] && near(nx, ny)) {
              out[q] = 1;
              hs.push(q);
            }
          }
        }
      }
      outside = out;
    }

    // her: what's not background, joined to the seed, left of the cut
    const keep = new Uint8Array(w * h);
    const stack = [(g.seed[1] - y0 + pad) * w + (g.seed[0] - x0 + pad)];
    keep[stack[0]] = 1;
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % w;
      const y = (p - x) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (!keep[q] && allowed(nx, ny) && (outside ? !outside[q] : !isBg(nx, ny))) {
          keep[q] = 1;
          stack.push(q);
        }
      }
    }
    // the white border: everything within BORDER of her
    const border = new Uint8Array(w * h);
    const offs: [number, number][] = [];
    for (let dy = -BORDER; dy <= BORDER; dy++) for (let dx = -BORDER; dx <= BORDER; dx++) if (dx * dx + dy * dy <= BORDER * BORDER) offs.push([dx, dy]);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!keep[y * w + x]) continue;
        // (only her edge pixels spread the border)
        if (keep[y * w + x - 1] && keep[y * w + x + 1] && keep[(y - 1) * w + x] && keep[(y + 1) * w + x]) continue;
        for (const [dx, dy] of offs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < w && ny < h) border[ny * w + nx] = 1;
        }
      }
    const full = new Uint8Array(w * h * 4);
    let minX = w, minY = h, maxX = 0, maxY = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const o = p * 4;
        if (keep[p]) {
          const i = at(x, y);
          full.set([px[i], px[i + 1], px[i + 2], 255], o);
        } else if (border[p]) full.set([255, 255, 255, 255], o);
        else continue;
        minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
      }
    // trim, then scale down with CanvasKit (smooth)
    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;
    const trimmed = new Uint8Array(tw * th * 4);
    for (let y = 0; y < th; y++) trimmed.set(full.subarray(((y + minY) * w + minX) * 4, ((y + minY) * w + minX + tw) * 4), y * tw * 4);
    const src = ck.MakeImage({ width: tw, height: th, colorType: ck.ColorType.RGBA_8888, alphaType: ck.AlphaType.Unpremul, colorSpace: ck.ColorSpace.SRGB }, trimmed, tw * 4);
    const outH = Math.round((th * WIDTH) / tw);
    const surface = ck.MakeSurface(WIDTH, outH);
    const canvas = surface.getCanvas();
    canvas.clear(ck.TRANSPARENT);
    const paint = new ck.Paint();
    canvas.drawImageRectOptions(src, ck.XYWHRect(0, 0, tw, th), ck.XYWHRect(0, 0, WIDTH, outH), ck.FilterMode.Linear, ck.MipmapMode.Linear, paint);
    const png = surface.makeImageSnapshot().encodeToBytes();
    fs.writeFileSync(path.join(OUT, `${g.id}.png`), png);
    console.log(`${g.id}: ${WIDTH}×${outH} → assets/girls/${g.id}.png`);
  }
}

main();
