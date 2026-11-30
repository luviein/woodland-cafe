import background from './source/background.png';
import leaves from './rewards/leaves.png';
import tickets from './rewards/tickets.png';
import seeds from './rewards/seeds.png';
import christmasSeeds from './rewards/christmasSeeds.png';
import shortcut from './rewards/shortcut.png';
import type { PassReward } from '../../data/christmasPass';
export { background as christmasPassBackground };
export const CHRISTMAS_PASS_KEY = 'christmasPass:background';
export { shortcut as christmasPassShortcutImage };
export const CHRISTMAS_PASS_SHORTCUT_KEY = 'christmasPass:shortcut';
export const CHRISTMAS_PASS_REWARD_IMAGES = { leaves, tickets, seeds, christmasSeeds } satisfies Record<PassReward['kind'], string>;
export const christmasPassRewardKey = (kind: PassReward['kind']): string => `christmasPass:reward:${kind}`;
/** Card centres measured from the supplied board at the game's 640x360 display size. */
export const CHRISTMAS_PASS_CARD_CENTRES = [171, 251, 331, 411, 491, 572] as const;
/** Reuse the supplied marker artwork as texture frames; the original PNG stays unchanged. */
export const CHRISTMAS_PASS_FRAMES = {
  tierGold: { x: 412, y: 512, width: 70, height: 68 },
  tierLocked: { x: 1036, y: 512, width: 70, height: 68 },
} as const;
