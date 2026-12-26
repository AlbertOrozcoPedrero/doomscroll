/** Where a tooltip goes: it points at what you tapped, and it's always whole on screen. */
import { checkAnchor, placeTip, realPlace } from '../Popover';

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

describe('points at the same place wherever on the thing you tap', () => {
  // a 40x40 item of the bar at 300,60, its 36x36 picture inside its border
  const real = at(300, 60);
  const inside = { x: 2, y: 2 };
  const size = { w: 36, h: 36 };
  const taps = [1, 9, 18, 35].flatMap((x) => [1, 18, 35].map((y) => ({ x, y })));
  const place = (m: ReturnType<typeof at>, shown: ReturnType<typeof at>, tap: { x: number; y: number }, scale = 1) =>
    realPlace(m, { x: 302 + tap.x * scale, y: 62 + tap.y * scale }, { shown, size, at: tap }, inside, { w: 40, h: 40 });

  it('measured right', () => {
    for (const t of taps) expect(place(real, at(302, 62, 36, 36), t)).toEqual(real);
  });
  it('measured a screen away (the feed\'s scroll)', () => {
    for (const t of taps) expect(place(at(300, 912), at(302, 914, 36, 36), t)).toEqual(real);
  });
  it('measured small and elsewhere (the phone before it zoomed in)', () => {
    for (const t of taps) expect(place(at(120, 500, 8, 8), at(120.4, 500.4, 7.2, 7.2), t)).toEqual(real);
  });
  it('really drawn smaller (a pack\'s objects when another is picked): where it shows', () => {
    const m = at(300.24, 60.24, 35.2, 35.2);
    for (const t of taps) expect(place(m, at(302, 62, 36 * 0.88, 36 * 0.88), t, 0.88)).toEqual(m);
  });
});
