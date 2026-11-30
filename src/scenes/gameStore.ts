import { normalisePlayerName } from '../logic/playerName';
import { claimPassTier } from '../logic/christmasPass';
import { PASS_REWARDS } from '../data/christmasPass';
import { gardenCheckpoint } from '../logic/garden';
import { claimMilestone, equipPlayerTitle, journalCheckpoint, type MilestoneId, type PlayerTitle } from '../logic/journal';
import { recordPlayerTitles } from '../logic/playerTitles';
import { museumCheckpoint } from '../logic/museum';
import { buyChristmasItem } from '../logic/christmasShop';
import type { CatalogueItem } from '../data/catalogueProducts';
import type Phaser from 'phaser';
import { createNewGame, seeTip, skipTutorial, type GameState } from '../logic/gameState';
import type { TipId } from '../data/tutorial';
import { loadGame, saveGame, type LoadResult } from '../logic/save';
import { advanceTutorial, type TutorialEvent, type TutorialState } from '../logic/tutorial';
import { browserSaveSlot, type SaveSlot } from '../storage/saveSlot';

// Where the one GameState lives while the game runs: Phaser's registry, a
// key-value store shared by every scene in the game. Scenes read the
// current state, compute a new one with the pure functions in
// logic/gameState.ts, and put it back. Going through these two helpers keeps
// the key and the type in one place.
//
// It also autosaves (GAME_DESIGN.md §6.1): every setGameState() between
// days writes the save slot, so no scene has to remember to save. During a
// cafe day nothing is written; the day's end saves once it's over.

const KEY = 'gameState';
/** True from opening the cafe until the day is over: no autosaves meanwhile. */
const DAY_KEY = 'cafeDayInProgress';
const CHECKPOINT_KEY = 'cafeDayCheckpoint';

/** The one save slot. Module-level: there's one per game, set at startup. */
let slot: SaveSlot = browserSaveSlot();

/**
 * Called once at startup (main.ts). Starts on a new game's state, marked
 * as mid-day so nothing is saved until the title screen picks Continue or
 * New game.
 */
export function initGameState(game: Phaser.Game, saveSlot: SaveSlot = browserSaveSlot()): void {
  slot = saveSlot;
  game.registry.set(DAY_KEY, true);
  game.registry.set(KEY, createNewGame());
  game.registry.set(CHECKPOINT_KEY, getGameState(game));
}

/** What's in the save slot: null if empty, else the loaded state or why it can't be loaded. */
export function readSave(): LoadResult | null {
  const text = slot.read();
  return text === null ? null : loadGame(text);
}

/** Title screen's Continue: carry on from the save. Saving resumes (it's between days). */
export function continueGame(owner: HasRegistry, state: GameState): void {
  owner.registry.set(DAY_KEY, false);
  owner.registry.set(KEY, state);
}

/** Title screen's New game: the old save is deleted, and Day 1 starts at once. */
export function startNewGame(owner: HasRegistry, playerName = ''): void {
  const name = playerName === '' ? '' : normalisePlayerName(playerName);
  if (name === null) return;
  slot.clear();
  owner.registry.set(KEY, { ...createNewGame(), playerName: name });
  owner.registry.set(CHECKPOINT_KEY, getGameState(owner));
  owner.registry.set(DAY_KEY, true);
  // The initial checkpoint has no provisional cafe earnings to roll back.
  if (name) slot.write(saveGame(getGameState(owner)));
}

/**
 * Opening the cafe: stop autosaving until the day ends. Called BEFORE the
 * day number moves on, so a save never holds a day that was started but
 * not finished.
 */
export function beginCafeDay(owner: HasRegistry): void {
  // WorldMap captures this before advancing the day; Floor must not overwrite it.
  if (!owner.registry.get(DAY_KEY) || !owner.registry.get(CHECKPOINT_KEY))
    owner.registry.set(CHECKPOINT_KEY, getGameState(owner));
  owner.registry.set(DAY_KEY, true);
}

/** The cafe day is over (or was left): autosaving resumes, starting with a save now. */
export function endCafeDay(owner: HasRegistry): void {
  owner.registry.set(DAY_KEY, false);
  saveNow(owner);
}

/** Writes the save slot now, mid-day or not (the dev console's `save`). */
export function saveNow(owner: HasRegistry): void {
  slot.write(saveGame(getGameState(owner)));
  owner.registry.set(CHECKPOINT_KEY, getGameState(owner));
}

/** Empties the save slot (the dev console's `wipesave`). */
export function deleteSave(): void {
  slot.clear();
}

/**
 * Anything with the game's registry: a scene, or the Game itself (the dev
 * console uses that, so its commands work whichever scene is running).
 */
type HasRegistry = { registry: Phaser.Data.DataManager };

/**
 * Something happened that the tutorial may be waiting for (GAME_DESIGN.md
 * §5.9): moves it on if so. Returns where the tutorial is afterwards.
 */
export function tutorialEvent(owner: HasRegistry, event: TutorialEvent): TutorialState {
  const state = getGameState(owner);
  if (event === 'skip') {
    setGameState(owner, skipTutorial(state));
    return 'done';
  }
  const tutorial = advanceTutorial(state.tutorial, event);
  if (tutorial !== state.tutorial) setGameState(owner, { ...state, tutorial });
  return tutorial;
}

export function getGameState(owner: HasRegistry): GameState {
  return owner.registry.get(KEY) as GameState;
}

/** Only committed XP can fund a claim; rewards never commit the current cafe day. */
export function claimChristmasPass(owner: HasRegistry, tier: number | 'all'): void {
  const before = getGameState(owner), inDay = !!owner.registry.get(DAY_KEY);
  let live = before;
  let checkpoint: GameState = inDay ? owner.registry.get(CHECKPOINT_KEY) ?? before : before;
  const tiers = tier === 'all' ? PASS_REWARDS.map((_, i) => i + 1) : [tier];
  for (const id of tiers) {
    const next = claimPassTier(live, id), saved = claimPassTier(checkpoint, id);
    if (next === live || saved === checkpoint) continue;
    live = next; checkpoint = saved;
  }
  if (live === before) return;
  if (!inDay) { setGameState(owner, live); return; }
  slot.write(saveGame(checkpoint));
  owner.registry.set(CHECKPOINT_KEY, checkpoint);
  owner.registry.set(KEY, live);
}

export function committedPassXp(owner: HasRegistry): number {
  const live = getGameState(owner);
  return owner.registry.get(DAY_KEY)
    ? Math.min(live.christmasPass.xp, (owner.registry.get(CHECKPOINT_KEY) as GameState | undefined)?.christmasPass.xp ?? 0)
    : live.christmasPass.xp;
}

/** Help receipts persist immediately, while unfinished cafe transactions still roll back. */
export function rememberTip(owner: HasRegistry, tip: TipId): void {
  const before = getGameState(owner), after = seeTip(before, tip);
  if (before === after) return;
  if (!owner.registry.get(DAY_KEY)) { setGameState(owner, after); return; }
  const checkpoint = seeTip(owner.registry.get(CHECKPOINT_KEY) ?? before, tip);
  slot.write(saveGame(checkpoint));
  owner.registry.set(CHECKPOINT_KEY, checkpoint);
  owner.registry.set(KEY, after);
}

/** Only journal rewards and cosmetics enter the pre-day save. */
function updateJournal(owner: HasRegistry, update: (state: GameState) => GameState): void {
  const before = getGameState(owner), after = update(before);
  if (after === before) return;
  if (!owner.registry.get(DAY_KEY)) { setGameState(owner, after); return; }
  const checkpoint = journalCheckpoint(owner.registry.get(CHECKPOINT_KEY) ?? before, before, after);
  if (!Number.isSafeInteger(checkpoint.leaves) || checkpoint.leaves < 0
    || !Number.isSafeInteger(checkpoint.museum.storedCases)) return;
  slot.write(saveGame(checkpoint));
  owner.registry.set(CHECKPOINT_KEY, checkpoint);
  owner.registry.set(KEY, after);
}

export function claimJournalMilestone(owner: HasRegistry, id: MilestoneId): void {
  updateJournal(owner, state => claimMilestone(state, id));
}

export function equipJournalTitle(owner: HasRegistry, title: PlayerTitle | null): void {
  updateJournal(owner, state => equipPlayerTitle(state, title));
}

export function unlockJournalTitles(owner: HasRegistry): void {
  updateJournal(owner, recordPlayerTitles);
}

export function setGameState(owner: HasRegistry, state: GameState): void {
  owner.registry.set(KEY, state);
  if (!owner.registry.get(DAY_KEY)) saveNow(owner);
}

/**
 * Calls `onChange` now with the current state, then again every time it's
 * replaced, until `scene` shuts down. The registry fires a
 * `changedata-<key>` event on every set(), so displays (like the wallet)
 * stay correct without each scene remembering to refresh them.
 */
export function watchGameState(scene: Phaser.Scene, onChange: (state: GameState) => void): void {
  onChange(getGameState(scene));
  const event = `changedata-${KEY}`;
  const listener = (_parent: unknown, state: GameState) => onChange(state);
  scene.registry.events.on(event, listener);
  // The registry belongs to the whole GAME, so it outlives the scene. Without
  // off() on shutdown, every visit to a scene would add one more listener,
  // each pointing at objects that no longer exist.
  scene.events.once('shutdown', () => scene.registry.events.off(event, listener));
}

/** Garden work persists even while the cafe day itself remains uncommitted. */
export function setGardenGameState(owner: HasRegistry, state: GameState): void {
  const before = getGameState(owner);
  if (state === before) return;
  if (owner.registry.get(DAY_KEY)) {
    const checkpoint = gardenCheckpoint(owner.registry.get(CHECKPOINT_KEY) ?? before, before, state);
    slot.write(saveGame(checkpoint));
    owner.registry.set(CHECKPOINT_KEY, checkpoint);
    owner.registry.set(KEY, state);
  } else setGameState(owner, state);
}

export function museumLeavesAvailable(owner: HasRegistry): number {
  const state = getGameState(owner);
  const checkpoint = owner.registry.get(CHECKPOINT_KEY) as GameState | undefined;
  return owner.registry.get(DAY_KEY) && checkpoint ? Math.min(state.leaves, checkpoint.leaves) : state.leaves;
}

export function setMuseumGameState(owner: HasRegistry, state: GameState): boolean {
  const before = getGameState(owner);
  if (state === before) return false;
  if (owner.registry.get(DAY_KEY)) {
    const checkpoint = museumCheckpoint(owner.registry.get(CHECKPOINT_KEY) ?? before, before, state);
    // A permanent purchase cannot be funded by earnings that would roll back.
    if (checkpoint.leaves < 0) return false;
    slot.write(saveGame(checkpoint));
    owner.registry.set(CHECKPOINT_KEY, checkpoint);
    owner.registry.set(KEY, state);
  } else setGameState(owner, state);
  return true;
}

/** Persist the same purchase against the pre-day save, without saving cafe work. */
export function purchaseChristmasItem(owner: HasRegistry, id: CatalogueItem): void {
  const before = getGameState(owner);
  const after = buyChristmasItem(before, id);
  if (owner.registry.get(DAY_KEY)) {
    const checkpoint = buyChristmasItem(owner.registry.get(CHECKPOINT_KEY) ?? before, id);
    slot.write(saveGame(checkpoint));
    owner.registry.set(CHECKPOINT_KEY, checkpoint);
    owner.registry.set(KEY, after);
  } else setGameState(owner, after);
}
