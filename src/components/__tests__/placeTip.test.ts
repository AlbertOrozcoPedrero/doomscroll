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

it('points at the thing itself, wherever on it you tap, when a phone measures it where it was before an animation', () => {
  // a 40x40 button really at 300,200, measured a whole screen lower; its icon is 10 in from its corner
  const measured = { x: 300, y: 1000, w: 40, h: 40 };
  for (const at of [{ x: 0, y: 0 }, { x: 12, y: 3 }, { x: 20, y: 20 }]) {
    const finger = { x: 310 + at.x, y: 210 + at.y };
    expect(realPlace(measured, finger, { x: 310, y: 1010 }, at)).toEqual({ x: 300, y: 200, w: 40, h: 40 });
  }
  // measured right: it stays where it is
  expect(realPlace({ x: 300, y: 200, w: 40, h: 40 }, { x: 315, y: 220 }, { x: 310, y: 210 }, { x: 5, y: 10 })).toEqual({ x: 300, y: 200, w: 40, h: 40 });
});
