export const PASS_SEASON = 'christmas2026' as const;
export const PASS_XP_PER_TIER = 100;
export const PASS_ACTIVITY_XP = { served: 5, harvests: 10, cleanDays: 20 } as const;
export type PassActivity = keyof typeof PASS_ACTIVITY_XP;
export type PassReward = { kind: 'leaves' | 'tickets' | 'seeds' | 'christmasSeeds'; amount: number };
const REWARD_SEQUENCE: readonly PassReward[] = [
  { kind: 'leaves', amount: 25 }, { kind: 'tickets', amount: 10 }, { kind: 'seeds', amount: 3 },
  { kind: 'leaves', amount: 50 }, { kind: 'tickets', amount: 20 }, { kind: 'christmasSeeds', amount: 3 },
  { kind: 'leaves', amount: 75 }, { kind: 'tickets', amount: 30 }, { kind: 'christmasSeeds', amount: 5 },
  { kind: 'tickets', amount: 50 },
];
export const PASS_REWARDS: readonly PassReward[] = [...REWARD_SEQUENCE, ...REWARD_SEQUENCE];
export const PASS_MAX_XP = PASS_REWARDS.length * PASS_XP_PER_TIER;
