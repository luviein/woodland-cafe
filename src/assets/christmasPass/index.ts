import background from './source/background.png';
export { background as christmasPassBackground };
export const CHRISTMAS_PASS_KEY = 'christmasPass:background';
/** Reuse the supplied marker artwork as texture frames; the original PNG stays unchanged. */
export const CHRISTMAS_PASS_FRAMES = {
  tierGold: { x: 412, y: 512, width: 70, height: 68 },
  tierLocked: { x: 1036, y: 512, width: 70, height: 68 },
} as const;
