import { WARDROBE_PANEL_ART } from '../art/sprites/wardrobePanel';
import { JOURNAL_IMAGES } from '../assets/journal';
import { SEED_PACKET_ART } from '../art/sprites/seedPackets';
import { CHRISTMAS_SEED_PACKET_ART } from '../art/sprites/christmasSeedPackets';
import { SEED_SHOP_ART } from '../art/sprites/seedShop';
import { MUSEUM_ART } from '../art/sprites/museum';
import { CHRISTMAS_SELL_ART } from '../art/sprites/christmasSell';
import { createGardenPreviews } from './gardenPreview';
import { createWaterfallPreview } from './waterfallPreview';
import { createMapFlowerPreview } from './flowerPreview';
import { createPrepLayerPreviews } from './prepLayerPreview';
import { christmasPassBackground, CHRISTMAS_PASS_REWARD_IMAGES, christmasPassShortcutImage } from '../assets/christmasPass';
import { PREP_LAYER_IMAGES } from '../assets/prep';
import { SEED_PANEL_ART } from '../art/sprites/seedPouchPanel';
import { SEED_POUCH_ART } from '../art/sprites/seedPouch';
import { GARDEN_ART } from '../art/sprites/garden';
import { CROP_MUTATION_ART } from '../art/sprites/cropMutations';
import { RUG_ART } from '../art/sprites/rugs';
import { CUSTOMER_SANTA_ART } from '../art/sprites/customerClothing';
import { WALLPAPER_CORNERS } from '../art/sprites/wallpaperCorners';
import { SIDE_WALLPAPER_ART } from '../art/sprites/sideWallpaper';
import { ROOM_FINISH_ART } from '../art/sprites/roomFinishes';
import './gallery.css';
import { COLLECTION_ART } from '../art/sprites/christmasClothing';
import { CATALOGUE_SAMPLES } from '../art/sprites/catalogueSamples';
import { CRITTER_ART, spriteQuality } from '../art/checks';
import { DRAWN_ART } from '../art/drawnArt';
import { framePixels, spriteSize } from '../art/pixelSprite';
import { ART_NAMES, CHRISTMAS_ART, SPRITE_ART, VIEW_ART, type ArtName } from '../art/spriteArt';
import { VIEW, viewFrame } from '../art/sprites/sheetCritters';
import { INGREDIENT_IDS } from '../data/ingredients';

// The sprite gallery (GAME_DESIGN.md §9.2), for `npm run dev` only: open
// /sprites.html. Every sprite in the game, grouped, with where it comes from,
// its frames, critters walking in every view, the same quality checks the
// tests run (art/checks.ts), and the critters next to the furniture at real
// scale. Read-only: change a sprite in its file (or drop a PNG in
// src/art/drawn/) and this page and the game both update.

/** The Marketplace stalls converted from the player's drawings. */
const MARKET_STALLS: readonly ArtName[] = ['pantryStall', 'specialtyStall', 'toolsStall', 'carpenterStall', 'noticeBoard'];
const WARDROBE_ART: readonly ArtName[] = [
  'foxSantaHat', 'foxSantaCoat',
  ...Object.keys(COLLECTION_ART) as ArtName[],
  'santaHat', 'santaCoat', 'hedgehogSantaPreview',
  'rabbitSantaHat', 'rabbitSantaCoat', 'rabbitSantaPreview',
  'mouseSantaHat', 'mouseSantaCoat', 'mouseSantaPreview',
  'deerSantaHat', 'deerSantaCoat', 'deerSantaPreview',
];

const STEP_MS = 140; // as ui/sprites.ts: how long each walking step shows

// ---- Groups -----------------------------------------------------------------

const GROUPS: [string, (name: ArtName) => boolean][] = [
  ['Woodland Wardrobe (supplied cabinet board)', n => n in WARDROBE_PANEL_ART],
  ['Museum (modular room and display cases)', n => n in MUSEUM_ART],
  ['Christmas crop exchange (supplied board and ticket)', n => n in CHRISTMAS_SELL_ART],
  ['Christmas seed packets (supplied reference)', n => n in CHRISTMAS_SEED_PACKET_ART],
  ['Seed Shop (supplied board)', n => n in SEED_SHOP_ART],
  ['Seed packets (supplied sheet)', n => n in SEED_PACKET_ART],
  ['Crop mutations (Golden and Christmas previews)', n => n in CROP_MUTATION_ART],
  ['Garden (native pixel art and supplied seed pouch)', n => n in GARDEN_ART || n in SEED_POUCH_ART || n in SEED_PANEL_ART],
  ['Catalogue outfit samples', (n) => n in CATALOGUE_SAMPLES],
  ['Drawing template', (n) => n === 'critterSkeleton'],
  ['Stall vendor', (n) => n === 'deerVendorIdle'],
  ['Wardrobe collection', (n) => WARDROBE_ART.includes(n) || n in CUSTOMER_SANTA_ART],
  ['Critters', (n) => CRITTER_ART.includes(n)],
  ['Room finishes', (n) => n in ROOM_FINISH_ART || n in SIDE_WALLPAPER_ART || n in WALLPAPER_CORNERS],
  ['Rugs', n => n in RUG_ART],
  ['Cafe', (n) => ['floor', 'wall', 'door', 'counter', 'table', 'chair', 'orderRug', 'pawPrint', 'mess', 'plate'].includes(n)],
  ['Kitchen', (n) => (INGREDIENT_IDS as string[]).includes(n) || n.endsWith('Layer') || n === 'toaster'],
  ['Christmas', (n) => (CHRISTMAS_ART as readonly ArtName[]).includes(n)],
  ['Outdoors and map', (n) => ['leaf', 'grass', 'forestFloor', 'tree', 'mapTree', 'mushroomPatch', 'berryBush', 'stall', 'cafeHouse', ...MARKET_STALLS].includes(n)],
  ['Icons and effects', () => true], // everything else
];

function groupOf(name: ArtName): string {
  return GROUPS.find(([, has]) => has(name))![0];
}

function source(name: ArtName): string {
  if (name in PREP_LAYER_IMAGES) return 'approved prep PNG (src/assets/prep/); frames below are code fallbacks';
  if (name in WARDROBE_PANEL_ART) return 'your supplied wardrobe reference with live item fields (tools/wardrobePanelArt.cjs)';
  if (name in MUSEUM_ART) return 'modular museum furnishings from your supplied reference (tools/museumArt.cjs)';
  if (name in CHRISTMAS_SELL_ART) return 'your supplied selling board and Christmas ticket (tools/christmasSellArt.cjs)';
  if (name in CHRISTMAS_SEED_PACKET_ART) return 'your supplied Christmas wrapping with existing native crop pictures (tools/christmasSeedPackets.cjs)';
  if (name in SEED_SHOP_ART) return 'your supplied Seed Shop board, with live row fields cleared (tools/seedShopArt.cjs)';
  if (DRAWN_ART.has(name)) return `your PNG (src/art/drawn/${name}.png)`;
  if (name in CATALOGUE_SAMPLES) return 'the selected critter wearing the advertised item with its gameplay fitting (sprites/catalogueSamples.ts)';
  if (name === 'critterSkeleton') return 'your neutral critter-skeleton.png drawing template';
  if (name === 'deerVendorIdle') return 'your deer in the Santa outfit, with matching blinking eyes (sprites/stallVendorIdle.ts)';
  if (name in COLLECTION_ART) return 'drawn in code from your Christmas reference, using the reviewed animal fittings (sprites/christmasClothing.ts)';
  if (WARDROBE_ART.includes(name)) return 'redrawn from your Christmas clothing reference, individually fitted (tools/wardrobeArt.cjs and tools/wardrobeCritters.cjs)';
  if (VIEW_ART.has(name)) return 'converted from your critter sheet';
  if ((CHRISTMAS_ART as readonly ArtName[]).includes(name)) return 'converted from your Christmas drawings';
  if (MARKET_STALLS.includes(name)) return 'converted from your Marketplace drawings';
  return 'drawn in code';
}

// ---- Drawing ----------------------------------------------------------------

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node: HTMLElementTagNameMap[K] = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

/** Draws one frame of a sprite onto a canvas context at a whole-number scale. */
function paint(ctx: CanvasRenderingContext2D, name: ArtName, frame: number, x0: number, y0: number, scale: number, flip = false): void {
  const sprite = SPRITE_ART[name];
  const { width } = spriteSize(sprite);
  for (const p of framePixels(sprite, frame)) {
    ctx.fillStyle = `#${p.color.toString(16).padStart(6, '0')}`;
    const x = flip ? width - 1 - p.x : p.x;
    ctx.fillRect(x0 + x * scale, y0 + p.y * scale, scale, scale);
  }
}

/** A canvas showing one frame at `scale`. */
function frameCanvas(name: ArtName, frame: number, scale: number, flip = false): HTMLCanvasElement {
  const { width, height } = spriteSize(SPRITE_ART[name]);
  const canvas = el('canvas', { width: width * scale, height: height * scale });
  paint(canvas.getContext('2d')!, name, frame, 0, 0, scale, flip);
  return canvas;
}

/** The scale that makes a sprite about `target` pixels on its long side (whole numbers keep pixels square). */
const scaleFor = (name: ArtName, target: number) => {
  const { width, height } = spriteSize(SPRITE_ART[name]);
  return Math.max(1, Math.floor(target / Math.max(width, height)));
};

/** Animations that run on the page: each redraws its canvas from the frame list, one step at a time. */
const walkers: { canvas: HTMLCanvasElement; name: ArtName; frames: number[]; flip: boolean; scale: number }[] = [];
let gardening: ReturnType<typeof createGardenPreviews> | null = null;
let waterfall: ReturnType<typeof createWaterfallPreview> | null = null;
function animate(time: number): void {
  gardening?.animate(time);
  waterfall?.animate(time);
  for (const w of walkers) {
    const ctx = w.canvas.getContext('2d')!;
    ctx.clearRect(0, 0, w.canvas.width, w.canvas.height);
    paint(ctx, w.name, w.frames[Math.floor(time / STEP_MS) % w.frames.length], 0, 0, w.scale, w.flip);
  }
  requestAnimationFrame(animate);
}

/** A critter walking in each direction it can face. */
function walkStrip(name: ArtName): HTMLElement {
  const strip = el('div', { className: 'walk' });
  const scale = scaleFor(name, 96);
  const { width, height } = spriteSize(SPRITE_ART[name]);
  const add = (label: string, frames: number[], flip = false) => {
    const canvas = el('canvas', { width: width * scale, height: height * scale });
    walkers.push({ canvas, name, frames, flip, scale });
    strip.append(el('div', { className: 'frame' }, canvas, `walking ${label}`));
  };
  if (VIEW_ART.has(name)) {
    for (const view of ['front', 'back', 'left', 'right'] as const) add(view, [viewFrame(VIEW[view], 1), viewFrame(VIEW[view], 2)]);
  } else {
    add('right', [1, 2]);
    add('left', [1, 2], true); // the game mirrors the right-facing art
  }
  return strip;
}

function card(name: ArtName): { node: HTMLElement; problems: string[] } {
  const sprite = SPRITE_ART[name];
  const { width, height } = spriteSize(sprite);
  const problems = spriteQuality(name);
  const scale = scaleFor(name, 72);
  const frames = el('div', { className: 'frames' });
  sprite.frames.forEach((_, f) => {
    const label = VIEW_ART.has(name) ? `${['front', 'back', 'left', 'right'][Math.floor(f / 3)]} ${['stand', 'step', 'step'][f % 3]}` : `frame ${f}`;
    frames.append(el('div', { className: 'frame' }, frameCanvas(name, f, scale), label));
  });
  frames.append(el('div', { className: 'frame' }, frameCanvas(name, 0, 1), 'game size'));
  const node = el(
    'div',
    { className: problems.length ? 'card warn' : 'card' },
    el('h3', {}, name),
    el('div', { className: 'meta' }, `${width}x${height}, ${sprite.frames.length} frame${sprite.frames.length > 1 ? 's' : ''}, ${source(name)}`),
    frames,
  );
  if (CRITTER_ART.includes(name) || VIEW_ART.has(name)) node.append(walkStrip(name));
  if (DRAWN_ART.has(name) || name in PREP_LAYER_IMAGES) {
    node.append(el('div', { className: 'meta' }, 'In the game your PNG is used; the checks and frames above are the code version it replaces.'));
  }
  if (problems.length) {
    const list = el('ul', { className: 'problems' });
    list.append(...problems.map((p) => el('li', {}, p)));
    node.append(list);
  }
  return { node, problems };
}

/** The critters next to a table, chairs and the counter, at real (game) proportions, enlarged. */
function scaleView(): HTMLElement {
  const S = 3, T = 24;
  const critters = CRITTER_ART;
  const widthTiles = 5 + critters.length * 2;
  const canvas = el('canvas', { width: widthTiles * T * S, height: 3 * T * S });
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < widthTiles; x++) for (let y = 0; y < 3; y++) paint(ctx, 'floor', (x + y) % 2, x * T * S, y * T * S, S);
  // The counter, then a table with a stool each side, on the middle row.
  for (let x = 0; x < 2; x++) paint(ctx, 'counter', 0, x * T * S, T * S, S);
  paint(ctx, 'chair', 0, 2 * T * S, T * S, S);
  paint(ctx, 'table', 0, 3 * T * S, T * S, S);
  paint(ctx, 'chair', 0, 4 * T * S, T * S, S);
  // Each critter standing on the middle row, feet on the tile's bottom edge.
  critters.forEach((name, i) => {
    const { width, height } = spriteSize(SPRITE_ART[name]);
    const tileX = 5.5 + i * 2;
    paint(ctx, name, 0, Math.round((tileX * T + T / 2 - width / 2) * S), (2 * T - height) * S, S);
  });
  return el('div', { className: 'scale-view' }, canvas);
}

// ---- The page -----------------------------------------------------------------

const FOLDED_KEY = 'woodland-sprite-gallery-folded';
function readFolded(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(FOLDED_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
const folded = readFolded();

function group(title: string, problemCount: number, content: HTMLElement): HTMLElement {
  const summary = el('summary', {}, title);
  if (problemCount) summary.append(el('span', { className: 'flag' }, `⚠ ${problemCount}`));
  const box = el('details', { className: 'group', open: !folded.has(title) }, summary, content);
  box.addEventListener('toggle', () => {
    if (box.open) folded.delete(title);
    else folded.add(title);
    try {
      localStorage.setItem(FOLDED_KEY, JSON.stringify([...folded]));
    } catch {
      // Just not remembered this time.
    }
  });
  return box;
}

function build(): void {
  const root = document.getElementById('gallery')!;
  const main = el('main');
  let total = 0;
  main.append(group('Side by side (real proportions)', 0, scaleView()));
  gardening = createGardenPreviews(paint);
  main.append(group('Gardening animations', 0, gardening.node));
  waterfall = createWaterfallPreview();
  main.append(group('Map waterfall PNG animation', 0, waterfall.node));
  main.append(group('Map flower repair PNG', 0, createMapFlowerPreview()));
  main.append(group('Approved bread, mushroom and jam layer PNGs', 0, createPrepLayerPreviews()));
  const journalCards = el('div', { className: 'cards' });
  for (const [name, url] of Object.entries(JOURNAL_IMAGES)) {
    const image = el('img', { src: url, alt: name });
    image.style.maxWidth = '100%'; image.style.imageRendering = 'pixelated';
    journalCards.append(el('article', { className: 'card' }, el('h3', {}, name), image,
      el('p', {}, 'Approved PNG from src/assets/journal/; original preserved in source/.')));
  }
  main.append(group('Field Journal PNG assets', 0, journalCards));
  const passPreview = el('img', { src: christmasPassBackground, alt: 'Approved blank Christmas Pass background' });
  passPreview.style.width = '640px'; passPreview.style.maxWidth = '100%'; passPreview.style.imageRendering = 'pixelated';
  main.append(group('Christmas Pass approved background', 0, passPreview));
  const passIcons = el('div', { className: 'cards' });
  for (const [name, url] of Object.entries(CHRISTMAS_PASS_REWARD_IMAGES)) {
    const icon = el('img', { src: url, alt: name });
    icon.width = 96; icon.height = 96; icon.style.imageRendering = 'pixelated';
    passIcons.append(el('article', { className: 'card' }, el('h3', {}, name), icon));
  }
  main.append(group('Christmas Pass approved reward icons', 0, passIcons));
  const shortcutPreview = el('img', { src: christmasPassShortcutImage, alt: 'Approved bow-ticket HUD shortcut, native 16px' });
  shortcutPreview.width = 96; shortcutPreview.height = 96; shortcutPreview.style.imageRendering = 'pixelated';
  main.append(group('Christmas Pass 16px shortcut', 0, shortcutPreview));
  for (const [title] of GROUPS) {
    const names = ART_NAMES.filter((n) => groupOf(n) === title);
    const cards = el('div', { className: 'cards' });
    let flagged = 0;
    for (const name of names) {
      const { node, problems } = card(name);
      if (problems.length) flagged++;
      cards.append(node);
    }
    total += flagged;
    main.append(group(`${title} (${names.length})`, flagged, cards));
  }
  const status = total ? `⚠ ${total} sprite${total > 1 ? 's' : ''} need a look` : 'All sprites pass the checks';
  root.append(el('header', {}, el('h1', {}, 'Woodland Cafe: sprites'), el('span', {}, `${ART_NAMES.length} sprites · ${status}`)), main);
  requestAnimationFrame(animate);
}

build();
