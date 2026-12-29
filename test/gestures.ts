/** Test gestures: a finger dragged on an element that uses PanResponder (it reads the touch history). */
import { fireEvent } from '@testing-library/react-native';

type El = Parameters<typeof fireEvent>[0];

const at = (x: number, y: number, t: number) => ({
  nativeEvent: { touches: [], changedTouches: [], pageX: x, pageY: y, timestamp: t },
  touchHistory: {
    numberActiveTouches: 1,
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: t,
    touchBank: [{ touchActive: true, startPageX: 100, startPageY: 100, startTimeStamp: 0, currentPageX: x, currentPageY: y, currentTimeStamp: t, previousPageX: 100, previousPageY: 100, previousTimeStamp: 0 }],
  },
});

/** Down on `el` and moved by (dx, dy), still held */
export async function hold(el: El, dx: number, dy: number) {
  await fireEvent(el, 'responderGrant', at(100, 100, 1));
  await fireEvent(el, 'responderMove', at(100 + dx, 100 + dy, 2));
}

/** One held, moved (dx, dy) further, still held */
export async function moveOn(el: El, dx: number, dy: number) {
  await fireEvent(el, 'responderMove', at(100 + dx, 100 + dy, 2.5));
}

/** One held, let go there */
export async function letGo(el: El, dx: number, dy: number) {
  await fireEvent(el, 'responderRelease', at(100 + dx, 100 + dy, 3));
}

/** Down on `el`, moved by (dx, dy), up */
export async function dragBy(el: El, dx: number, dy: number) {
  await hold(el, dx, dy);
  await letGo(el, dx, dy);
}
