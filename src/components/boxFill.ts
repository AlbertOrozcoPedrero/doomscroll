/** A bento box's fill: a dark base with a touch of its tint, ~90% opaque so whatever is behind never fights the text. */
const BOX_BASE = [18, 16, 26];
const BOX_TINT = 0.2;
const BOX_ALPHA = 'e6'; // 90%
export function boxFill(tint: string, alpha = BOX_ALPHA): string {
  const m = /^#([0-9a-f]{6})/i.exec(tint);
  if (!m) return `#12101a${alpha}`;
  const n = parseInt(m[1], 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(BOX_BASE[i] + (v - BOX_BASE[i]) * BOX_TINT));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}${alpha}`;
}
