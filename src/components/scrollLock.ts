/**
 * While a finger is on a scrollable area inside a post (e.g. an expanded effects box that
 * overflows), the night pager must not take the vertical drag. The area sets this on touch start.
 */
let locked = false;
export const lockPagerScroll = (on: boolean) => {
  locked = on;
};
export const isPagerScrollLocked = () => locked;
