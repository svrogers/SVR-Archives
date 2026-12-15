/** How many CRT iframes may be nested inside each other. */
export const MAX_INCEPTION_DEPTH = 4;

/** How many frames deep this window is (0 = the real top-level page). */
export function frameDepth(): number {
  let depth = 0;
  let w: Window = window;
  while (w !== w.parent) {
    depth++;
    w = w.parent;
  }
  return depth;
}
