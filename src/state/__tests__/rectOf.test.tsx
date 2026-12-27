/** Where things are at night and in the morning's shop: a phone can still measure the phone in the scene as small, on the nightstand. */
import { renderHook } from '@testing-library/react-native';
import { rectOf, useStagePlace } from '../fx';

type Box = (x: number, y: number, w: number, h: number) => void;
const ref = (v: object) => ({ current: v }) as never;
const root = { measureInWindow: (cb: Box) => cb(0, 24, 390, 800) };
/** measured low and small; laid out 60 under the screen's top */
const avatar = { measureInWindow: (cb: Box) => cb(200, 610, 8, 8), measureLayout: (_in: object, cb: Box) => cb(16, 60, 40, 40) };

it('at night and in the morning: where it is laid out in the screen; anywhere else, or not in it: as measured', async () => {
  const low = { x: 200, y: 610, w: 8, h: 8 };
  expect(await rectOf(ref(avatar))).toEqual(low);
  const { unmount } = await renderHook(() => useStagePlace(ref(root)));
  expect(await rectOf(ref(avatar))).toEqual({ x: 16, y: 84, w: 40, h: 40 });
  expect(await rectOf(ref({ ...avatar, measureLayout: (_in: object, _cb: Box, fail: () => void) => fail() }))).toEqual(low);
  await unmount();
  expect(await rectOf(ref(avatar))).toEqual(low);
});
