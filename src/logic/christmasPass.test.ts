import { describe, expect, it } from 'vitest';
import { addPassActivity, christmasPassActive, claimPassTier, emptyChristmasPass, passActivityCheckpoint, validChristmasPass } from './christmasPass';
import { createNewGame } from './gameState';
import { loadGame, saveGame } from './save';

const december = new Date(2026, 11, 1);
const full = () => addPassActivity(createNewGame(), { served: 200 }, december);

describe('Christmas Pass 2026', () => {
  it('uses local December boundaries, a dev override, activity rates and a capped XP total', () => {
    expect(christmasPassActive(new Date(2026, 10, 30, 23, 59))).toBe(false);
    expect(christmasPassActive(december)).toBe(true);
    expect(christmasPassActive(new Date(2026, 11, 31, 23, 59))).toBe(true);
    expect(christmasPassActive(new Date(2027, 0, 1))).toBe(false);
    expect(christmasPassActive(new Date(2027, 11, 1))).toBe(false);
    const before = createNewGame();
    expect(addPassActivity(before, { served: 1 }, new Date(2026, 10, 30))).toBe(before);
    expect(addPassActivity(before, { served: 2, harvests: 3, cleanDays: 1 }, december).christmasPass.xp).toBe(60);
    expect(addPassActivity(before, { served: 20 }, new Date(2026, 10, 30), true).christmasPass.xp).toBe(100);
    expect(addPassActivity(before, { served: -1 }, december)).toBe(before);
    expect(full().christmasPass.xp).toBe(1000);
    expect(addPassActivity(full(), { served: Number.MAX_SAFE_INTEGER }, december).christmasPass.xp).toBe(1000);
  });

  it('claims each free tier once, rejecting locked/invalid tiers and unsafe rewards atomically', () => {
    const fresh = createNewGame();
    expect(claimPassTier(fresh, 1)).toBe(fresh);
    expect(claimPassTier(full(), 11).christmasPass.claimed).toEqual([]);
    const before = full(), snapshot = structuredClone(before);
    let state = before;
    for (let tier = 1; tier <= 10; tier++) state = claimPassTier(state, tier);
    expect(state.leaves).toBe(150);
    expect(state.christmasTickets).toBe(110);
    expect(state.garden.seeds.mushroom).toBe(3);
    expect(state.garden.seasonalSeeds.mushroom).toBe(8);
    expect(state.christmasPass.claimed).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(claimPassTier(state, 1)).toBe(state);
    const unsafe = { ...before, leaves: Number.MAX_SAFE_INTEGER };
    expect(claimPassTier(unsafe, 1)).toBe(unsafe);
    expect(before).toEqual(snapshot);
  });

  it('reconciles only newly earned garden XP against a pre-day checkpoint', () => {
    const checkpoint = createNewGame();
    const before = addPassActivity(checkpoint, { served: 20 }, december);
    const after = addPassActivity(before, { harvests: 1 }, december);
    expect(passActivityCheckpoint(checkpoint, before, after)).toEqual({
      ...emptyChristmasPass(), xp: 10, activities: { served: 0, harvests: 1, cleanDays: 0 },
    });
  });

  it('loads older saves with an empty pass, retains receipts and rejects damaged counters', () => {
    const legacy = JSON.parse(saveGame(createNewGame()));
    legacy.version = 23; delete legacy.state.christmasPass;
    legacy.state.leaves = 123;
    const older = loadGame(JSON.stringify(legacy));
    expect(older.ok && older.state.christmasPass).toEqual(emptyChristmasPass());
    expect(older.ok && older.state.leaves).toBe(123);
    const awarded = claimPassTier(full(), 1);
    const loaded = loadGame(saveGame(awarded));
    expect(loaded.ok && loaded.state).toEqual(awarded);
    expect(validChristmasPass({ ...awarded.christmasPass, claimed: [1, 1] })).toBe(false);
    expect(validChristmasPass({ ...emptyChristmasPass(), claimed: [1] })).toBe(false);
    expect(validChristmasPass({ ...emptyChristmasPass(), xp: 1000 })).toBe(false);
    expect(loadGame(saveGame({ ...awarded, christmasPass: { ...awarded.christmasPass, xp: -1 } })).ok).toBe(false);
  });
});
