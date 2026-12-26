/** Where a tooltip goes: it points at what you tapped, and it's always whole on screen. */
import { checkAnchor, placeTip } from '../Popover';

const screen = { W: 393, H: 852, top: 40, bottom: 20 };
const at = (x: number, y: number, w = 40, h = 40) => ({ x, y, w, h });

it('its tail is under the middle of the thing, and the box stays on screen', () => {
  for (const x of [16, 60, 176, 300, 337]) {
    const t = placeTip({ anchor: at(x, 60), h: 120, ...screen });
    expect(t.left + t.tail).toBe(x + 20);
    expect(t.left).toBeGreaterThanOrEqual(8);
    expect(t.left + t.w).toBeLessThanOrEqual(393 - 8);
  }
});

it('goes on its side when it fits there, else on the other one', () => {
  expect(placeTip({ anchor: at(100, 300), h: 120, ...screen }).side).toBe('below');
  expect(placeTip({ anchor: at(100, 300), h: 120, ...screen, prefer: 'above' }).side).toBe('above');
  expect(placeTip({ anchor: at(100, 700), h: 120, ...screen }).side).toBe('above');
  expect(placeTip({ anchor: at(100, 100), h: 120, ...screen, prefer: 'above' }).side).toBe('below');
});

it('never covers the thing or leaves the screen, however tall it is', () => {
  for (const h of [80, 250, 900]) for (const y of [60, 300, 500, 760]) for (const prefer of ['below', 'above'] as const) {
    const a = at(100, y);
    const t = placeTip({ anchor: a, h, ...screen, prefer });
    const bottom = t.y + Math.min(h, t.max);
    expect(t.y).toBeGreaterThanOrEqual(40);
    expect(bottom).toBeLessThanOrEqual(852 - 20);
    if (t.side === 'below') expect(t.y).toBeGreaterThan(a.y + a.h);
    else expect(bottom).toBeLessThan(a.y);
  }
});

it('trusts the finger when the measured place is wrong or missing', () => {
  const real = at(100, 300);
  expect(checkAnchor(real, { x: 110, y: 310 })).toEqual(real);
  expect(checkAnchor(real, null)).toEqual(real);
  // measured a screen away (the feed's scroll)
  expect(checkAnchor(at(100, 1152), { x: 120, y: 320 })).toEqual(real);
  expect(checkAnchor(null, { x: 120, y: 320 })).toEqual({ x: 108, y: 308, w: 24, h: 24 });
  expect(checkAnchor(null, null)).toBeNull();
});
