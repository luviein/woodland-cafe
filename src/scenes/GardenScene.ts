import { spriteSize } from '../art/pixelSprite';
import { addPassActivity } from '../logic/christmasPass';
import { finishGardenWork, gardenStandPoint, gardenWorkProgress, startGardenWork, stepGardenWork, HARVEST_DISPLAY_SECONDS, stepHarvestDisplay, type HarvestDisplay, type GardenWork } from '../logic/gardenWork';
import { GardenWorkEffect } from '../ui/GardenWorkEffect';
import { setFacing } from '../ui/sprites';
import { VIEW, viewFrame } from '../art/sprites/sheetCritters';
import { SeedPouchPanel } from '../ui/SeedPouchPanel';
import { gardenAnimationPose, harvestDisplayPose, HARVEST_AURA, harvestAuraOpacity } from '../art/gardenAnimation';
import Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH } from '../config/display';
import { CROPS, GARDEN_PLOTS, type CropId, type SeedType } from '../data/crops';
import { activeCropEvent, cropArtName, cropName, cropRemaining, cropStage, harvestYield, seedCount } from '../logic/garden';
import { devSettings } from '../debug/devSettings';
import { createMover, stepMover, walkToward, type Mover } from '../logic/outdoor';
import { layoutPoint } from '../layout/positions';
import { arrangeable, sizeBox } from '../layout/arrangeable';
import { addArt, artKey } from '../ui/art';
import { Button } from '../ui/Button';
import { createPlayerSprite, addTree } from '../ui/sprites';
import { attachPlayerWorldTitle } from '../ui/playerWorldTitle';
import { COLORS, TEXT, css } from '../ui/theme';
import { WalletDisplay } from '../ui/WalletDisplay';
import { getGameState, setGardenGameState, watchGameState } from './gameStore';
import { SPRITE_ART, type ArtName } from '../art/spriteArt';

/** A separate visit: FloorScene stays paused, so returning resumes its live orders. */
export class GardenScene extends Phaser.Scene {
  private harvestDisplay: HarvestDisplay | null = null;
  private heldHarvest!: Phaser.GameObjects.Image;
  private harvestAura!: Phaser.GameObjects.Graphics;
  private harvestOffset = { x: 0, y: 0 };
  private work: GardenWork | null = null;
  private workEffect!: GardenWorkEffect;
  private workOffset = { x: 0, y: 0 };
  private from: 'cafe' | 'map' = 'map';
  private selected: CropId = 'mushroom';
  private selectedSeed: SeedType = 'normal';
  private pouchPanel: SeedPouchPanel | null = null;
  private selectedLabel!: Phaser.GameObjects.Text;
  private plots: { bed: Phaser.GameObjects.Image; crop: Phaser.GameObjects.Image; status: Phaser.GameObjects.Text }[] = [];
  private hint!: Phaser.GameObjects.Text;
  private player!: Mover;
  private sprite!: Phaser.GameObjects.Container;

  constructor() { super('GardenScene'); }

  init(request: { from?: 'cafe' | 'map' }): void {
    this.from = request?.from === 'cafe' ? 'cafe' : 'map';
  }

  create(): void {
    this.harvestDisplay = null; this.work = null; this.selected = 'mushroom'; this.selectedSeed = 'normal'; this.pouchPanel = null; this.plots = [];
    const point = (name: string, x: number, y: number) => layoutPoint('garden', name, { x, y });
    const groundAt = point('ground', 0, 0);
    const ground = this.add.renderTexture(groundAt.x, groundAt.y, BASE_WIDTH, BASE_HEIGHT).setOrigin(0);
    for (let y = 0; y < BASE_HEIGHT; y += 16) for (let x = 0; x < BASE_WIDTH; x += 16)
      ground.drawFrame(artKey('grass'), (x / 16 + y / 16 * 3) % 4, x, y);
    arrangeable(this, 'garden', 'ground', groundAt, ground, ...sizeBox(this, groundAt.x, groundAt.y, BASE_WIDTH, BASE_HEIGHT));
    const headerAt = point('header', 320, 24);
    const title = this.add.text(headerAt.x, headerAt.y, 'Your kitchen garden', { ...TEXT.heading, color: css(COLORS.paper), stroke: css(COLORS.ink), strokeThickness: 4 }).setOrigin(0.5);
    arrangeable(this, 'garden', 'header', headerAt, title);
    const walletAt = point('wallet', 8, 8);
    const wallet = new WalletDisplay(this, walletAt.x, walletAt.y);
    arrangeable(this, 'garden', 'wallet', walletAt, wallet);
    const doorAt = point('returnDoor', 70, 108);
    const door = addArt(this, doorAt.x, doorAt.y, 'gardenDoor').setScale(2).setInteractive({ useHandCursor: true });
    door.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.returnToEntrance());
    const back = new Button(this, doorAt.x, doorAt.y + 40, 100, 26, this.from === 'cafe' ? 'Cafe' : 'Map', COLORS.book, () => this.returnToEntrance());
    arrangeable(this, 'garden', 'returnDoor', doorAt, door, back);
    for (let i = 0; i < 2; i++) {
      const at = point('tree.' + i, i === 0 ? 50 : 590, i === 0 ? 312 : 240);
      arrangeable(this, 'garden', 'tree.' + i, at, addTree(this, at.x, at.y, i === 0 ? 'oak' : 'pine').setScale(3));
    }
    const fenceAt = point('fence', 136, 324);
    const fences = this.add.container(fenceAt.x, fenceAt.y);
    for (let i = 0; i < 14; i++) fences.add(addArt(this, i * 32, 0, 'gardenFence').setOrigin(0, 1));
    arrangeable(this, 'garden', 'fence', fenceAt, fences);
    const tableAt = point('seedTable', 124, 250);
    const table = addArt(this, tableAt.x, tableAt.y, 'gardenTable').setInteractive({ useHandCursor: true });
    const pouch = addArt(this, tableAt.x, tableAt.y - 4, 'seedPouch').setOrigin(0.5, 1).setInteractive({ useHandCursor: true });
    table.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.openPouch());
    pouch.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.openPouch());
    const tableLabel = this.add.text(tableAt.x, tableAt.y + 24, 'Seed pouch', { ...TEXT.label, fontSize: '10px', stroke: css(COLORS.ink), strokeThickness: 3 }).setOrigin(0.5);
    arrangeable(this, 'garden', 'seedTable', tableAt, table, pouch, tableLabel);
    const selectedAt = point('selectedCrop', 356, 64);
    this.selectedLabel = this.add.text(selectedAt.x, selectedAt.y, '', { ...TEXT.heading, fontSize: '12px', color: css(COLORS.paper), stroke: css(COLORS.ink), strokeThickness: 3 }).setOrigin(0.5);
    arrangeable(this, 'garden', 'selectedCrop', selectedAt, this.selectedLabel);
    for (let i = 0; i < GARDEN_PLOTS; i++) {
      const at = point('plot.' + i, 212 + i % 3 * 144, 132 + Math.floor(i / 3) * 100);
      const bed = addArt(this, at.x, at.y + 6, 'gardenSoil').setInteractive({ useHandCursor: true });
      const crop = addArt(this, at.x, at.y + 2, 'gardenMushroom');
      const status = this.add.text(at.x, at.y + 46, '', { ...TEXT.label, fontSize: '10px', align: 'center', color: css(COLORS.paper), stroke: css(COLORS.ink), strokeThickness: 3 }).setOrigin(0.5);
      bed.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.tend(i));
      this.plots.push({ bed, crop, status });
      arrangeable(this, 'garden', 'plot.' + i, at, bed, crop, status);
    }
    const entry = point('entry', 70, 180);
    this.player = createMover(entry);
    this.sprite = createPlayerSprite(this, () => false).setPosition(entry.x, entry.y).setDepth(500);
    attachPlayerWorldTitle(this, this.sprite, () => !this.harvestDisplay);
    // Standing in front of a bed must not block the next tap to water or harvest it.
    this.sprite.disableInteractive();
    arrangeable(this, 'garden', 'entry', entry, this.sprite);
    this.workOffset = point('actionEffect', 0, 0);
    this.workEffect = new GardenWorkEffect(this);
    arrangeable(this, 'garden', 'actionEffect', this.workOffset, this.workEffect);
    this.harvestOffset = point('harvestDisplay', 0, 0);
    this.harvestAura = this.add.graphics().setDepth(609).setVisible(false);
    for (const pixel of HARVEST_AURA) this.harvestAura.fillStyle(0xffd46b, pixel.alpha).fillRect(pixel.x, pixel.y, 1, 1);
    this.heldHarvest = addArt(this, 0, 0, 'mushroom').setVisible(false).setDepth(610);
    arrangeable(this, 'garden', 'harvestDisplay', this.harvestOffset, this.heldHarvest, this.harvestAura,
      ...sizeBox(this, 0, 0, 38, 38));
    const hintAt = point('hint', 344, 344);
    this.hint = this.add.text(hintAt.x, hintAt.y, 'Open the seed pouch on the table to choose seeds, then plant and water.', {
      ...TEXT.label, fontSize: '11px', align: 'center', wordWrap: { width: 520 }, stroke: css(COLORS.ink), strokeThickness: 3,
    }).setOrigin(0.5);
    arrangeable(this, 'garden', 'hint', hintAt, this.hint);
    watchGameState(this, state => { wallet.setLeaves(state.leaves); this.refresh(); });
    this.time.addEvent({ delay: 250, loop: true, callback: () => this.refresh() });
    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length || this.pouchPanel || this.harvestDisplay) return;
      this.cancelWork();
      this.player = walkToward(this.player, { x: pointer.worldX, y: pointer.worldY }, { x: 32, y: 82, width: 560, height: 210 });
    });
    this.input.keyboard?.on('keydown-ESC', this.returnToEntrance, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown-ESC', this.returnToEntrance, this));
  }

  update(_time: number, delta: number): void {
    if (this.harvestDisplay) {
      this.harvestDisplay = stepHarvestDisplay(this.harvestDisplay, delta / 1000);
      if (this.harvestDisplay) this.showHarvestDisplay();
      else { this.heldHarvest.setVisible(false); this.harvestAura.setVisible(false); setFacing(this.sprite, null); }
      return;
    }
    const wasWalking = this.player.target !== null;
    this.player = stepMover(this.player, delta * 0.1);
    // Keep movement precise for facing; pixelArt rounds only the rendered pixels.
    // Rounding here made diagonal steps alternate between sideways and forwards.
    this.sprite.setPosition(this.player.position.x, this.player.position.y);
    // Arrival starts the animation; time spent walking never shortens the work.
    this.updateWork(wasWalking ? 0 : delta / 1000);
  }

  private tend(index: number): void {
    if (this.pouchPanel || this.harvestDisplay || this.work?.index === index) return;
    const state = getGameState(this), work = startGardenWork(state, index, this.selected, Date.now(), this.selectedSeed);
    this.cancelWork();
    if (!work) {
      this.hint.setText(state.garden.plots[index] ? 'Still growing. Come back when it is ready.' : 'No seeds for this crop. Visit the Marketplace Seeds stall.');
      return;
    }
    this.work = work;
    this.player = walkToward(this.player, gardenStandPoint(this.plots[index].bed), { x: 32, y: 82, width: 560, height: 210 });
    this.hint.setText(`Walking to ${work.action} the bed.`);
  }

  private cancelWork(): void {
    this.harvestDisplay = null;
    this.heldHarvest.setVisible(false);
    this.harvestAura.setVisible(false);
    this.work = null;
    this.player = { ...this.player, target: null };
    this.workEffect.setVisible(false);
    setFacing(this.sprite, null);
    for (const image of this.sprite.list) if (image instanceof Phaser.GameObjects.Image) image.y = 24;
  }

  private updateWork(seconds: number): void {
    const work = this.work;
    if (!work) return;
    const stepped = stepGardenWork(work, this.player, seconds);
    if (stepped.finished) {
      this.cancelWork();
      const state = getGameState(this), roll = Math.random();
      const next = finishGardenWork(state, work, Date.now(), activeCropEvent(new Date(), !!devSettings.allSeasons), roll, Math.random);
      if (next === state) { this.hint.setText('That bed changed. Choose it again.'); return; }
      setGardenGameState(this, work.action === 'harvest'
        ? addPassActivity(next, { harvests: 1 }, new Date(), !!devSettings.allSeasons) : next);
      if (work.action === 'harvest') {
        this.harvestDisplay = { crop: work.crop, variant: work.variant, secondsLeft: HARVEST_DISPLAY_SECONDS };
        this.showHarvestDisplay();
      }
      this.hint.setText(work.action === 'plant' ? 'Planted! Tap this bed to water it.' : work.action === 'water'
        ? 'Watered! Your crop keeps growing while you are away.'
        : `${harvestYield(work.crop, roll) === 8 ? 'Double harvest! ' : ''}Harvested ${harvestYield(work.crop, roll)} ${cropName(work.crop, work.variant)}${work.variant === 'ordinary' ? ' into your stock.' : '. Saved with your special crops.'}`);
      return;
    }
    this.work = stepped.work;
    if (this.player.target || !this.work) return;
    const bed = this.plots[work.index].bed;
    if (!this.workEffect.visible) this.hint.setText(`${{ plant: 'Planting', water: 'Watering', harvest: 'Harvesting' }[work.action]}. Click elsewhere to cancel.`);
    this.workEffect.setPosition(bed.x + this.workOffset.x, bed.y + this.workOffset.y).show(this.work);
    setFacing(this.sprite, 'back');
    const bob = gardenAnimationPose(work.action, gardenWorkProgress(this.work)).bodyY;
    for (const image of this.sprite.list) if (image instanceof Phaser.GameObjects.Image) {
      image.setFrame(viewFrame(VIEW.back, 0)); image.y = 24 + bob;
    }
  }

  private showHarvestDisplay(): void {
    if (!this.harvestDisplay) return;
    const height = spriteSize(SPRITE_ART[getGameState(this).animal]).height;
    const pose = harvestDisplayPose(height);
    setFacing(this.sprite, 'front');
    for (const image of this.sprite.list) if (image instanceof Phaser.GameObjects.Image) {
      image.setFrame(viewFrame(VIEW.front)); image.y = 24;
    }
    this.heldHarvest.setTexture(artKey(cropArtName(this.harvestDisplay.crop, this.harvestDisplay.variant) as ArtName), 0).setVisible(true).setPosition(
      this.player.position.x + 12 + pose.item.x + this.harvestOffset.x,
      this.player.position.y + pose.item.y + this.harvestOffset.y,
    );
    this.harvestAura.setPosition(this.heldHarvest.x, this.heldHarvest.y)
      .setVisible(this.harvestDisplay.crop === 'mushroom')
      .setAlpha(harvestAuraOpacity(this.harvestDisplay.secondsLeft));
  }

  private refresh(): void {
    const state = getGameState(this), now = Date.now();
    this.selectedLabel.setText(`${this.selectedSeed === 'christmas' ? 'Christmas ' : ''}${CROPS[this.selected].name} seeds: x${seedCount(state.garden, this.selected, this.selectedSeed)}  |  Choose from the pouch`);
    this.pouchPanel?.refresh(state.garden, state.ingredients);
    this.plots.forEach(({ crop, status }, i) => {
      const plant = state.garden.plots[i];
      crop.setVisible(plant !== null);
      if (!plant) { status.setText('Empty bed'); return; }
      crop.setTexture(artKey(cropArtName(plant.crop, plant.variant, true) as ArtName), cropStage(plant, now));
      const seconds = Math.ceil(cropRemaining(plant, now) / 1000);
      const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      status.setText(`${cropName(plant.crop, plant.variant)}\n${plant.wateredAt === null ? 'Tap to water' : seconds === 0 ? 'Ready — tap to harvest' : time}`);
    });
  }

  private openPouch(): void {
    if (this.pouchPanel || this.harvestDisplay) return;
    this.cancelWork();
    this.pouchPanel = new SeedPouchPanel(this, this.selected, (crop, seed) => {
      this.selected = crop;
      this.selectedSeed = seed;
      this.hint.setText(`${CROPS[crop].name}: tap an empty bed to plant, then tap again to water.`);
      this.refresh();
      this.closePouch();
    }, () => this.closePouch(), this.selectedSeed);
  }

  private closePouch(): void {
    const panel = this.pouchPanel;
    // Keep the modal active until this pointer-up has finished dispatching.
    this.time.delayedCall(0, () => { panel?.destroy(); if (this.pouchPanel === panel) this.pouchPanel = null; });
  }

  private returnToEntrance(): void {
    if (this.pouchPanel) { this.closePouch(); return; }

    this.cancelWork();
    if (this.from === 'cafe' && this.scene.isPaused('FloorScene')) {
      this.scene.resume('FloorScene');
      this.scene.stop();
    } else this.scene.start('WorldMapScene', { current: 'garden' });
  }
}
