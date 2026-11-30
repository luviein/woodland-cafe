import { PASS_ACTIVITY_XP, PASS_MAX_XP, PASS_REWARDS, PASS_SEASON, PASS_XP_PER_TIER, type PassActivity } from '../data/christmasPass';
import type { GameState } from './gameState';

export interface ChristmasPass {
  season: typeof PASS_SEASON;
  xp: number;
  activities: Record<PassActivity, number>;
  claimed: readonly number[];
}
const COUNTER_CAP = 1000000;
const activities = Object.keys(PASS_ACTIVITY_XP) as PassActivity[];
export const emptyChristmasPass = (): ChristmasPass => ({
  season: PASS_SEASON, xp: 0, activities: { served: 0, harvests: 0, cleanDays: 0 }, claimed: [],
});
const xpFor = (counts: ChristmasPass['activities']) => Math.min(PASS_MAX_XP,
  activities.reduce((sum, key) => sum + counts[key] * PASS_ACTIVITY_XP[key], 0));

/** Local-calendar boundaries match the seasonal stall; time is injected by callers. */
export function christmasPassActive(today: Date, preview = false): boolean {
  return preview || today.getFullYear() === 2026 && today.getMonth() === 11;
}
export function christmasPassEnds(): Date { return new Date(2027, 0, 1); }

export function validChristmasPass(value: unknown): value is ChristmasPass {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const pass = value as Record<string, unknown>, counts = pass.activities;
  if (pass.season !== PASS_SEASON || !counts || typeof counts !== 'object' || Array.isArray(counts)) return false;
  const numbers = counts as ChristmasPass['activities'];
  if (!activities.every(key => Number.isSafeInteger(numbers[key]) && numbers[key] >= 0 && numbers[key] <= COUNTER_CAP)
    || !Number.isSafeInteger(pass.xp) || (pass.xp as number) < 0 || (pass.xp as number) % 5 !== 0
    || (pass.xp as number) > xpFor(numbers)
    // Older passes may have recorded more activity while XP was capped at 1000.
    || (pass.xp !== xpFor(numbers) && (pass.xp as number) < 1000) || !Array.isArray(pass.claimed)) return false;
  return new Set(pass.claimed).size === pass.claimed.length && pass.claimed.every(tier =>
    Number.isInteger(tier) && tier >= 1 && tier <= PASS_REWARDS.length && tier * PASS_XP_PER_TIER <= (pass.xp as number));
}

export function addPassActivity(state: GameState, increments: Partial<Record<PassActivity, number>>, today: Date, preview = false): GameState {
  if (!christmasPassActive(today, preview) || !Object.values(increments).every(n => Number.isSafeInteger(n) && n >= 0)) return state;
  const counts = { ...state.christmasPass.activities };
  for (const key of activities) counts[key] = Math.min(COUNTER_CAP, counts[key] + Math.min(COUNTER_CAP, increments[key] ?? 0));
  if (activities.every(key => counts[key] === state.christmasPass.activities[key])) return state;
  const earned = activities.reduce((sum, key) => sum + (counts[key] - state.christmasPass.activities[key]) * PASS_ACTIVITY_XP[key], 0);
  return { ...state, christmasPass: { ...state.christmasPass, activities: counts, xp: Math.min(PASS_MAX_XP, state.christmasPass.xp + earned) } };
}

/** Apply only newly earned harvest counts to the pre-day save; cafe XP remains provisional. */
export function passActivityCheckpoint(checkpoint: GameState, before: GameState, after: GameState): ChristmasPass {
  const counts = { ...checkpoint.christmasPass.activities };
  for (const key of activities) counts[key] = Math.min(COUNTER_CAP,
    counts[key] + Math.max(0, after.christmasPass.activities[key] - before.christmasPass.activities[key]));
  const earned = activities.reduce((sum, key) => sum + (counts[key] - checkpoint.christmasPass.activities[key]) * PASS_ACTIVITY_XP[key], 0);
  return { ...checkpoint.christmasPass, activities: counts, xp: Math.min(PASS_MAX_XP, checkpoint.christmasPass.xp + earned) };
}

export function passTierUnlocked(pass: ChristmasPass, tier: number): boolean {
  return Number.isInteger(tier) && tier >= 1 && tier <= PASS_REWARDS.length && pass.xp >= tier * PASS_XP_PER_TIER;
}

/** There is deliberately no premium grant path. Every reward and its receipt change together. */
export function claimPassTier(state: GameState, tier: number): GameState {
  if (!passTierUnlocked(state.christmasPass, tier) || state.christmasPass.claimed.includes(tier)) return state;
  const reward = PASS_REWARDS[tier - 1];
  const current = reward.kind === 'leaves' ? state.leaves : reward.kind === 'tickets' ? state.christmasTickets
    : reward.kind === 'seeds' ? state.garden.seeds.mushroom : state.garden.seasonalSeeds.mushroom;
  if (!Number.isSafeInteger(current + reward.amount)) return state;
  const paid = { ...state, christmasPass: { ...state.christmasPass, claimed: [...state.christmasPass.claimed, tier].sort((a, b) => a - b) } };
  if (reward.kind === 'leaves') return { ...paid, leaves: current + reward.amount };
  if (reward.kind === 'tickets') return { ...paid, christmasTickets: current + reward.amount };
  const key = reward.kind === 'seeds' ? 'seeds' : 'seasonalSeeds';
  return { ...paid, garden: { ...paid.garden, [key]: { ...paid.garden[key], mushroom: current + reward.amount } } };
}
