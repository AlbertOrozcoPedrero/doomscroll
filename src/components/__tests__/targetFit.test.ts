import { targetFit } from '../Hud';

it("the target's numbers keep their size where they fit, and shrink where they don't", () => {
  expect(targetFit('99,999', '/ 100,000', 195)).toBe(1);
  expect(targetFit('9,999,999', '/ 200,000 ✓', 357)).toBe(1);
  // (the smallest phones, with a double target)
  const small = targetFit('9,999,999', '/ 200,000 ✓', 195);
  expect(small).toBeLessThan(1);
  expect(small).toBeGreaterThan(0.7);
  // before it's measured
  expect(targetFit('9,999,999', '/ 200,000 ✓', 0)).toBe(1);
});
