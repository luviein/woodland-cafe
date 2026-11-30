import { beforeEach, expect, it, vi } from 'vitest';
import { createNewGame } from '../logic/gameState';

const harness = vi.hoisted(() => ({ state: undefined as unknown, destroy: vi.fn(), close: null as (() => void) | null }));
vi.mock('phaser', () => ({ default: { Scene: class {}, GameObjects: { Container: class {} } } }));
vi.mock('../ui/ChristmasPassPanel', () => ({ ChristmasPassPanel: class {
  destroy = harness.destroy;
  constructor(_scene: unknown, close: () => void) { harness.close = close; }
} }));
vi.mock('../ui/InventoryPanel', () => ({ InventoryPanel: class {} }));
vi.mock('../ui/NotesPanel', () => ({ NotesPanel: class {} }));
vi.mock('../ui/Button', () => ({ Button: class {} }));
vi.mock('../audio/audio', () => ({}));
vi.mock('./gameStore', () => ({ getGameState: () => harness.state, watchGameState: vi.fn() }));
import { HudScene } from './HudScene';

beforeEach(() => { vi.clearAllMocks(); harness.close = null; harness.state = { ...createNewGame(), tutorial: 'done' }; });
function fixture(keys: string[]) {
  const hud = new HudScene();
  const paused = new Set(['FloorScene']);
  const scenes = keys.map(key => ({ scene: { key }, children: { getByName: vi.fn<() => unknown>(() => null) } }));
  const timers: (() => void)[] = [];
  const resume = vi.fn((key: string) => paused.delete(key));
  const pause = vi.fn((key: string) => paused.add(key));
  Object.assign(hud, {
    scene: { manager: { getScenes: () => [hud, ...scenes] }, pause, resume, isPaused: (key: string) => paused.has(key) },
    time: { delayedCall: (_delay: number, action: () => void) => timers.push(action) },
    panel: { setVisible: vi.fn() },
  });
  return { hud, scenes, paused, pause, resume, flush: () => { while (timers.length) timers.shift()!(); } };
}

it('opens directly, defers close, and resumes only scenes it paused', () => {
  const { hud, pause, resume, paused, flush } = fixture(['GardenScene']);
  hud.toggleChristmasPass();
  expect(pause).toHaveBeenCalledExactlyOnceWith('GardenScene');
  expect(harness.close).not.toBeNull();
  harness.close!(); harness.close!();
  expect(resume).not.toHaveBeenCalled();
  flush();
  expect(harness.destroy).toHaveBeenCalledOnce();
  expect(resume).toHaveBeenCalledExactlyOnceWith('GardenScene');
  expect(paused.has('FloorScene')).toBe(true);
});

it('does not stack over inventory, notes or the stall pass, and rejects the title screen', () => {
  for (const overlay of ['inventory', 'notes']) {
    const { hud, pause } = fixture(['OutdoorScene']);
    Object.assign(hud, { [overlay]: {} });
    hud.toggleChristmasPass();
    expect(pause).not.toHaveBeenCalled();
  }
  const { hud, pause, scenes } = fixture(['OutdoorScene']);
  scenes[0].children.getByName.mockReturnValue({});
  hud.toggleChristmasPass();
  expect(pause).not.toHaveBeenCalled();
  const title = fixture(['TitleScene']);
  title.hud.toggleChristmasPass();
  expect(title.pause).not.toHaveBeenCalled();
});
