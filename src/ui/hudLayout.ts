import { BASE_HEIGHT } from '../config/display';
import { layoutPoint } from '../layout/positions';
import { MAP_HUD } from '../data/mapPresentation';

// Where the corner buttons are (HudScene), shared so other screens can keep
// clear of them, and so Grandma's arrow can point at the ? button. Movable
// in Arrange mode (GAME_DESIGN.md §9.3), so read them when they're needed.

const SIZE = 22;

/** The speaker button's centre: the bottom-left corner, clear of every screen's own buttons. */
export function speakerButton(): { x: number; y: number; size: number } {
  return { ...layoutPoint('hud', 'speaker', { x: 16, y: BASE_HEIGHT - 16 }), size: SIZE };
}

/** Grandma's notes button, just right of the speaker. */
export function notesButton(): { x: number; y: number; size: number } {
  const speaker = speakerButton();
  return { ...layoutPoint('hud', 'notes', { x: speaker.x + speaker.size + 4, y: speaker.y }), size: SIZE };
}

/** The basket icon sits beside the speaker and notes without crowding footer hints. */
export function inventoryButton(): { x: number; y: number; width: number; height: number } {
  const notes = notesButton();
  return { ...layoutPoint('hud', 'inventory', { x: notes.x + notes.size + 4, y: notes.y }), width: SIZE, height: SIZE };
}

/** The illustrated map has its own basket position; both rows keep an even gap. */
export function christmasPassButton(onMap = false): { x: number; y: number; size: number } {
  const inventory = onMap ? layoutPoint('worldMap', 'hud.inventory', MAP_HUD.inventory) : inventoryButton();
  const size = onMap ? MAP_HUD.inventory.size : SIZE;
  return { ...layoutPoint('hud', onMap ? 'christmasPassMap' : 'christmasPass', {
    x: inventory.x + size + (onMap ? 7 : 4), y: inventory.y,
  }), size };
}

/**
 * Story boxes along the bottom start here: right of both buttons while
 * they're in the bottom-left corner, else at the screen's own margin.
 */
export function bottomBoxLeft(): number {
  const inventory = inventoryButton();
  const right = Math.max(...[speakerButton(), notesButton(), { ...inventory, size: inventory.width }, christmasPassButton()].filter((b) => b.y > BASE_HEIGHT - 70 && b.x < 160).map((b) => b.x + b.size / 2 + 8), 8);
  return right;
}
