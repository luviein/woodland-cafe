import { emptyGarden } from './garden';
import { emptyMuseum } from './museum';
import { defaultFinishes } from '../data/roomFinishes';
import { CAFE_ROOM } from '../data/cafeRoom';
import { describe, expect, it } from 'vitest';
import { STARTER_INGREDIENTS } from '../data/ingredients';
import { LEAF_CONFIG } from '../data/leafConfig';
import { createNewGame, earnLeaves, leavesLeftToday, pickUpLeaves, spendLeaves, startNextDay } from './gameState';
import { startingFurniture } from './furniture';
import { availableRecipes } from './orders';

describe('createNewGame', () => {
  it('starts on day 1 with no Leaves, the starter ingredients and their stock, no upgrades, and the tutorial ahead', () => {
    expect(createNewGame()).toEqual({
      playerName: '',
      journal: { claimed: [], equippedTitle: null, unlockedTitles: [] },
      cropWeights: {},
      cropRecords: {},
      museum: emptyMuseum(),
      cropCollection: [],
      christmasTickets: 0,
      christmasPass: { season: 'christmas2026', xp: 0, activities: { served: 0, harvests: 0, cleanDays: 0 }, claimed: [] },
      garden: emptyGarden(),
      room: [...CAFE_ROOM],
      roomFinishes: defaultFinishes(CAFE_ROOM),
      ownedFinishes: [],
      ownedClothing: ['santaHat', 'santaCoat'],
      animal: 'hedgehog',
      outfit: { hat: null, top: null, cape: null, shoes: null },
      day: 1,
      leaves: 0,
      ingredients: STARTER_INGREDIENTS,
      upgrades: [],
      stock: { bread: 30, mushroom: 30, jam: 30, chilli: 0, tuna: 0, tomato: 0 },
      leavesPickedToday: 0,
      foragedToday: [],
      furniture: startingFurniture(),
      employees: [],
      tutorial: 'intro',
      tipsSeen: [],
    });
  });

  it('can be used directly to work out what can be ordered', () => {
    expect(availableRecipes(createNewGame())).toContain('jamBread');
  });

});

describe('earnLeaves', () => {
  it('adds to the wallet without changing the state it was given', () => {
    const before = createNewGame();
    const after = earnLeaves(earnLeaves(before, 5), 3);
    expect(after.leaves).toBe(8);
    expect(before.leaves).toBe(0);
  });

  it('earning nothing is fine', () => {
    expect(earnLeaves(createNewGame(), 0).leaves).toBe(0);
  });

  it('rejects negative and fractional amounts', () => {
    expect(() => earnLeaves(createNewGame(), -1)).toThrow(/whole number/);
    expect(() => earnLeaves(createNewGame(), 1.5)).toThrow(/whole number/);
  });
});

describe('spendLeaves', () => {
  it('takes from the wallet, down to exactly 0', () => {
    const state = earnLeaves(createNewGame(), 10);
    expect(spendLeaves(state, 4).leaves).toBe(6);
    expect(spendLeaves(state, 10).leaves).toBe(0);
    expect(state.leaves).toBe(10);
  });

  it('never goes below 0, and rejects negative and fractional amounts', () => {
    const state = earnLeaves(createNewGame(), 3);
    expect(() => spendLeaves(state, 4)).toThrow(/can't pay 4 with 3/);
    expect(() => spendLeaves(state, -1)).toThrow(/whole number/);
    expect(() => spendLeaves(state, 0.5)).toThrow(/whole number/);
  });
});

describe('startNextDay', () => {
  it('moves to the next day and keeps the wallet and everything owned', () => {
    const before = earnLeaves(createNewGame(), 20);
    const after = startNextDay(before);
    expect(after).toEqual({ ...before, day: 2 });
    expect(before.day).toBe(1);
  });

  it("resets today's leaf pickups", () => {
    expect(startNextDay(pickUpLeaves(createNewGame(), 4)).leavesPickedToday).toBe(0);
  });
});

describe('leaf pickups and the daily cap', () => {
  const CAP = { ...LEAF_CONFIG, leavesPerDay: 10 };

  it('picked-up Leaves go into the wallet and count towards the cap', () => {
    const state = pickUpLeaves(pickUpLeaves(createNewGame(), 3), 2);
    expect(state.leaves).toBe(5);
    expect(state.leavesPickedToday).toBe(5);
    expect(leavesLeftToday(state, CAP)).toBe(5);
  });

  it('never says less than 0 left (e.g. the cap was lowered mid-day)', () => {
    expect(leavesLeftToday(pickUpLeaves(createNewGame(), 12), CAP)).toBe(0);
  });
});
