import { beforeEach, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { addPassActivity } from '../logic/christmasPass';
import { createNewGame, type GameState } from '../logic/gameState';
import { CHRISTMAS_PASS_KEY } from '../assets/christmasPass';

const harness = vi.hoisted(() => {
  class Node {
    name = ''; declare text: string; visible = true; enabled = true;
    x = 0; y = 0; width = 24; height = 24; frame = { width: 24, height: 24 };
    list: Node[] = []; events = new Map<string, () => void>();
    constructor(public scene?: unknown) {}
    setName(v: string) { this.name = v; return this; }
    setText(v: string) { this.text = v; return this; }
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
    setVisible(v: boolean) { this.visible = v; return this; }
    setEnabled(v: boolean) { this.enabled = v; return this; }
    setOrigin() { return this; } setScale() { return this; } setDepth() { return this; }
    setInteractive() { return this; } setStrokeStyle() { return this; } setFontSize() { return this; }
    setColor() { return this; } setStroke() { return this; } setTexture() { return this; }
    setDisplaySize() { return this; }
    setSize(width: number, height: number) { this.width = width; this.height = height; return this; }
    add(value: Node | Node[]) { this.list.push(...(Array.isArray(value) ? value : [value])); return this; }
    once(event: string, action: () => void) { this.events.set(event, action); return this; }
    destroy() { this.events.get('destroy')?.(); }
  }
  return { Node, state: undefined as unknown, committed: 0, claim: vi.fn(),
    buttons: [] as (Node & { press(): void })[], removeTimer: vi.fn() };
});
vi.mock('phaser', () => ({ default: { GameObjects: { Container: harness.Node, Events: { DESTROY: 'destroy' } },
  Input: { Keyboard: { Events: { ANY_KEY_DOWN: 'keydown' } } } } }));
vi.mock('./art', () => ({ addArt: () => new harness.Node(), artKey: (key: string) => key }));
vi.mock('./LeafText', () => ({ LeafText: harness.Node }));
vi.mock('./Button', () => ({ Button: class extends harness.Node {
  constructor(scene: unknown, _x: number, _y: number, _w: number, _h: number, text: string, _colour: number, private action: () => void) {
    super(scene); this.text = text; harness.buttons.push(this);
  }
  press() { if (this.enabled) this.action(); }
} }));
vi.mock('../scenes/gameStore', () => ({
  getGameState: () => harness.state, committedPassXp: () => harness.committed, claimChristmasPass: harness.claim,
}));
vi.mock('../layout/arrangeable', () => ({ arrangeable: vi.fn(), arrangeablePanel: vi.fn() }));

import { ChristmasPassPanel } from './ChristmasPassPanel';

beforeEach(() => {
  vi.clearAllMocks(); harness.buttons.length = 0;
  harness.state = createNewGame(); harness.committed = 0;
});
const button = (name: string) => harness.buttons.find(node => node.name === name)!;
function fixture() {
  const scene = { add: {
    existing: vi.fn(), rectangle: () => new harness.Node(), image: vi.fn((..._args: unknown[]) => new harness.Node()),
    text: () => new harness.Node(), container: () => new harness.Node(),
  }, time: { addEvent: () => ({ remove: harness.removeTimer }) },
  input: { keyboard: { on: vi.fn(), off: vi.fn() } } };
  const close = vi.fn();
  const panel = new ChristmasPassPanel(scene as unknown as Phaser.Scene, close);
  return { panel, scene, close };
}

it('uses the full background explicitly when badge frames have replaced the texture default', () => {
  const { scene } = fixture();
  expect(scene.add.image).toHaveBeenCalledWith(0, 0, CHRISTMAS_PASS_KEY, '__BASE');
});

it('offers no premium actions and keeps locked free rewards disabled', () => {
  fixture();
  expect(harness.buttons.some(node => node.name.toLowerCase().includes('premium'))).toBe(false);
  expect(button('card.0.claim').text).toBe('Locked');
  button('card.0.claim').press(); button('claimAll').press();
  expect(harness.claim).not.toHaveBeenCalled();
});

it('uses committed XP for claims and shows only real tiers on the final page of twenty levels', () => {
  harness.state = addPassActivity(createNewGame(), { served: 400 }, new Date(2026, 11, 5));
  const { panel, scene } = fixture();
  expect(button('card.0.claim').text).toBe('Finish day');
  expect(button('card.0.claim').enabled).toBe(false);
  harness.committed = 2000; panel.refresh();
  button('next').press();
  expect(button('next').enabled).toBe(true);
  expect(button('previous').enabled).toBe(true);
  expect(button('card.4.claim').visible).toBe(true);
  button('next').press(); button('next').press();
  expect(button('next').enabled).toBe(false);
  expect(button('card.1.claim').visible).toBe(true);
  expect(button('card.4.claim').visible).toBe(false);
  const track = panel.list.find(node => node.name === 'track') as unknown as { list: { name: string; visible: boolean; width: number }[] };
  expect(track.list.find(node => node.name === 'card.2.marker')?.visible).toBe(false);
  expect(track.list.find(node => node.name === 'tierRail')?.width).toBe(143);
  expect(track.list.find(node => node.name === 'tierFill')?.width).toBe(115);
  button('previous').press(); button('previous').press();
  button('card.0.claim').press();
  expect(harness.claim).toHaveBeenCalledWith(scene, 7);
  harness.state = { ...(harness.state as GameState), christmasPass: { ...(harness.state as GameState).christmasPass, claimed: [7] } };
  panel.refresh();
  expect(button('card.0.claim').text).toBe('Claimed');
  expect(button('card.0.claim').enabled).toBe(false);
});

it('blocks paging in missions and removes its keyboard listener and timer on destruction', () => {
  const { panel, scene, close } = fixture();
  const onKey = scene.input.keyboard.on.mock.calls[0][1] as (event: Partial<KeyboardEvent>) => void;
  onKey({ key: 'Escape', repeat: true }); expect(close).not.toHaveBeenCalled();
  button('missions').press();
  expect(button('missions').text).toBe('Back');
  expect(button('next').enabled).toBe(false);
  onKey({ key: 'Escape', repeat: false }); expect(close).toHaveBeenCalledOnce();
  panel.destroy();
  expect(scene.input.keyboard.off).toHaveBeenCalledWith('keydown', onKey);
  expect(harness.removeTimer).toHaveBeenCalledOnce();
});
