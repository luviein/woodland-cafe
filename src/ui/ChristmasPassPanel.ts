import Phaser from 'phaser';
import { CHRISTMAS_PASS_KEY, CHRISTMAS_PASS_CARD_CENTRES, christmasPassRewardKey } from '../assets/christmasPass';
import { BASE_HEIGHT, BASE_WIDTH } from '../config/display';
import { PASS_MAX_XP, PASS_REWARDS, PASS_XP_PER_TIER, type PassActivity } from '../data/christmasPass';
import words from '../data/texts/christmasPass.json';
import { devSettings } from '../debug/devSettings';
import { arrangeable, arrangeablePanel } from '../layout/arrangeable';
import { layoutPoint } from '../layout/positions';
import { christmasPassActive, christmasPassEnds, claimPassTier, passTierUnlocked } from '../logic/christmasPass';
import { claimChristmasPass, committedPassXp, getGameState } from '../scenes/gameStore';
import { artKey } from './art';
import { Button } from './Button';
import { LeafText } from './LeafText';
import { COLORS, TEXT, css } from './theme';
import { PASS_TIER_MARKER_KEY } from './passTierMarkers';

const PAGE_SIZE = 6;
const small = { ...TEXT.body, fontSize: '10px' };
type Placed = Phaser.GameObjects.Container | Phaser.GameObjects.Image | Phaser.GameObjects.Text | Phaser.GameObjects.Rectangle;

/** Approved snowy board, with live free rewards and a disabled premium preview. */
export class ChristmasPassPanel extends Phaser.GameObjects.Container {
  private page = 0;
  private showingMissions = false;
  private readonly track: Phaser.GameObjects.Container;
  private readonly missions: Phaser.GameObjects.Container;
  private readonly level: Phaser.GameObjects.Text;
  private readonly xp: Phaser.GameObjects.Text;
  private readonly countdown: Phaser.GameObjects.Text;
  private readonly xpFill: Phaser.GameObjects.Rectangle;
  private readonly tierFill: Phaser.GameObjects.Rectangle;
  private readonly tierRail: Phaser.GameObjects.Rectangle;
  private readonly pageText: Phaser.GameObjects.Text;
  private readonly previousPage: Button;
  private readonly nextPage: Button;
  private readonly claimAll: Button;
  private readonly missionButton: Button;
  private readonly missionCounts: Record<PassActivity, Phaser.GameObjects.Text>;
  private readonly cards: {
    icon: Phaser.GameObjects.Image; quantity: LeafText;
    claim: Button; marker: Phaser.GameObjects.Image; tier: Phaser.GameObjects.Text;
  }[] = [];
  private readonly timer: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene, private readonly close: () => void) {
    super(scene, 0, 0);
    scene.add.existing(this);
    this.setName('christmasPass');
    this.add(scene.add.rectangle(0, 0, BASE_WIDTH, BASE_HEIGHT, COLORS.overlay, 0.7).setOrigin(0).setInteractive());
    // Adding badge frames changes Phaser's default frame; explicitly select the complete PNG.
    this.place('board', 320, 180, scene.add.image(0, 0, CHRISTMAS_PASS_KEY, '__BASE').setDisplaySize(BASE_WIDTH, BASE_HEIGHT));
    this.place('title', 330, 39, scene.add.text(0, 0, words.title, { ...TEXT.heading, fontSize: '23px' }).setOrigin(0.5));
    this.button('close', 612, 29, 24, 24, words.close, () => this.close(), COLORS.reset);
    this.place('levelPaper', 202, 93, scene.add.rectangle(0, 0, 42, 20, 0xffdc95).setStrokeStyle(2, COLORS.ink));
    this.level = this.text('level', 202, 93, '', 10);
    this.place('xpTrack', 335, 93, scene.add.rectangle(0, 0, 205, 20, 0x663c32).setStrokeStyle(2, 0xe9af6f));
    this.xpFill = this.place('xpFill', 234, 85, scene.add.rectangle(0, 0, 0, 16, 0xffc54b).setOrigin(0));
    this.xp = this.text('xp', 335, 93, '', 11).setColor(css(COLORS.paper)).setStroke(css(COLORS.ink), 2);
    this.countdown = this.text('countdown', 526, 65, '', 10).setColor(css(COLORS.paper));

    this.track = this.place('track', 0, 0, scene.add.container());
    this.text('freeLabel', 79, 164, words.free, 16, this.track);
    // The supplied premium cards stay untouched; one caption explains their unavailable state.
    this.text('premiumLabel', 81, 260, words.premium, 10, this.track).setColor('#ffffff');
    // Clear all baked badges first, including slots unused on the final page.
    this.place('railPaper', 370, 209, scene.add.image(0, 0, CHRISTMAS_PASS_KEY, 'railPaper').setDisplaySize(484, 32), this.track);
    this.tierRail = this.place('tierRail', 136, 209, scene.add.rectangle(0, 0, 464, 7, 0x8b4e31).setOrigin(0, 0.5).setStrokeStyle(1, COLORS.ink), this.track);
    this.tierFill = this.place('tierFill', 136, 207, scene.add.rectangle(0, 0, 0, 4, 0xffbd43).setOrigin(0), this.track);
    for (let index = 0; index < PAGE_SIZE; index++) {
      const x = CHRISTMAS_PASS_CARD_CENTRES[index];
      const icon = this.place(`card.${index}.icon`, x, 152, scene.add.image(0, 0, christmasPassRewardKey('leaves'), '__BASE').setOrigin(0.5), this.track);
      const quantity = this.place(`card.${index}.quantity`, x, 173, new LeafText(scene, 0, 0, '', { ...small, fontSize: '9px' }, 0.5, 0.5), this.track);
      const claim = this.button(`card.${index}.claim`, x, 185, 56, 12, '', () => this.claim(this.page * PAGE_SIZE + index + 1), COLORS.serve, this.track).setFontSize(9);
      const marker = this.place(`card.${index}.marker`, x, 209, scene.add.image(0, 0, PASS_TIER_MARKER_KEY, 'locked'), this.track);
      const tier = this.text(`card.${index}.tier`, x, 209, '', 13, this.track);
      this.cards.push({ icon, quantity, claim, marker, tier });
    }

    this.missions = this.place('missionsPanel', 0, 0, scene.add.container()).setVisible(false);
    this.place('missionPaper', 368, 214, scene.add.rectangle(0, 0, 468, 177, COLORS.paper).setStrokeStyle(2, COLORS.ink), this.missions);
    this.text('missionTitle', 368, 141, words.missionTitle, 15, this.missions);
    this.missionCounts = {
      served: this.text('mission.served', 368, 173, '', 11, this.missions),
      harvests: this.text('mission.harvests', 368, 214, '', 11, this.missions),
      cleanDays: this.text('mission.cleanDays', 368, 255, '', 11, this.missions),
    };
    this.text('missionHelp', 368, 290, words.missionHelp, 8, this.missions);
    this.missionButton = this.button('missions', 122, 325, 70, 18, words.missions, () => {
      this.showingMissions = !this.showingMissions; this.refresh();
    }, COLORS.book).setFontSize(10);
    this.previousPage = this.button('previous', 238, 325, 18, 18, words.previous, () => this.turn(-1), COLORS.book).setFontSize(12);
    this.pageText = this.text('page', 322, 325, '', 10);
    this.nextPage = this.button('next', 405, 325, 18, 18, words.next, () => this.turn(1), COLORS.book).setFontSize(12);
    this.claimAll = this.button('claimAll', 521, 325, 78, 18, words.claimAll, () => this.claim('all'), COLORS.serve).setFontSize(10);

    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === 'Escape') this.close();
      else if (event.key === 'ArrowLeft') { event.preventDefault(); this.previousPage.press(); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); this.nextPage.press(); }
    };
    scene.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, onKey);
    this.timer = scene.time.addEvent({ delay: 60000, loop: true, callback: () => this.refresh() });
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.timer.remove();
      scene.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, onKey);
    });
    arrangeablePanel(scene, 'christmasPass', 'panel', this);
    this.refresh();
  }

  private place<T extends Placed>(name: string, x: number, y: number, object: T, parent: Phaser.GameObjects.Container = this): T {
    const point = layoutPoint('christmasPass', name, { x, y });
    object.setName(name).setPosition(point.x, point.y);
    parent.add(object); arrangeable(this.scene, 'christmasPass', name, point, object);
    return object;
  }
  private text(name: string, x: number, y: number, value: string, size: number, parent: Phaser.GameObjects.Container = this): Phaser.GameObjects.Text {
    return this.place(name, x, y, this.scene.add.text(0, 0, value, { ...TEXT.body, fontSize: `${size}px`, align: 'center' }).setOrigin(0.5), parent);
  }
  private button(name: string, x: number, y: number, width: number, height: number, label: string, action: () => void, colour: number, parent: Phaser.GameObjects.Container = this): Button {
    return this.place(name, x, y, new Button(this.scene, 0, 0, width, height, label, colour, action), parent);
  }
  private turn(direction: number): void {
    this.page = Math.max(0, Math.min(Math.ceil(PASS_REWARDS.length / PAGE_SIZE) - 1, this.page + direction));
    this.refresh();
  }
  private claim(tier: number | 'all'): void {
    claimChristmasPass(this.scene, tier); this.refresh();
  }

  refresh(): void {
    const state = getGameState(this.scene), pass = state.christmasPass, committed = committedPassXp(this.scene);
    const now = new Date(), active = christmasPassActive(now);
    const preview = !!devSettings.allSeasons && !active;
    const left = Math.max(0, christmasPassEnds().getTime() - now.getTime());
    this.countdown.setText(preview ? words.preview : active ? words.ends.replace('{days}', String(Math.floor(left / 86400000)))
      .replace('{hours}', String(Math.floor(left / 3600000) % 24)) : now.getTime() < new Date(2026, 11, 1).getTime() ? words.starts : words.ended);
    const level = Math.floor(pass.xp / PASS_XP_PER_TIER);
    this.level.setText(words.level.replace('{level}', String(level)));
    this.xp.setText(pass.xp >= PASS_MAX_XP ? words.full : words.xp.replace('{xp}', String(pass.xp % PASS_XP_PER_TIER)).replace('{target}', String(PASS_XP_PER_TIER)));
    this.xpFill.setSize(Math.round(201 * (pass.xp >= PASS_MAX_XP ? 1 : pass.xp % PASS_XP_PER_TIER / PASS_XP_PER_TIER)), 16);
    const count = Math.min(PAGE_SIZE, PASS_REWARDS.length - this.page * PAGE_SIZE);
    this.tierRail.setSize(CHRISTMAS_PASS_CARD_CENTRES[count - 1] + 28 - 136, 7);
    const visibleUnlocked = Math.max(0, Math.min(count, level - this.page * PAGE_SIZE));
    this.tierFill.setSize(visibleUnlocked === 0 ? 0 : CHRISTMAS_PASS_CARD_CENTRES[visibleUnlocked - 1] - 136, 4);
    this.track.setVisible(!this.showingMissions); this.missions.setVisible(this.showingMissions);
    this.missionButton.setText(this.showingMissions ? words.back : words.missions);
    this.previousPage.setEnabled(!this.showingMissions && this.page > 0);
    this.nextPage.setEnabled(!this.showingMissions && (this.page + 1) * PAGE_SIZE < PASS_REWARDS.length);
    this.pageText.setVisible(!this.showingMissions).setText(words.page.replace('{first}', String(this.page * PAGE_SIZE + 1))
      .replace('{last}', String(Math.min(PASS_REWARDS.length, (this.page + 1) * PAGE_SIZE))).replace('{total}', String(PASS_REWARDS.length)));
    this.claimAll.setEnabled(PASS_REWARDS.some((_, i) => (i + 1) * PASS_XP_PER_TIER <= committed && claimPassTier(state, i + 1) !== state));
    for (const key of ['served', 'harvests', 'cleanDays'] as const) this.missionCounts[key].setText(words[key].replace('{count}', String(pass.activities[key])));
    this.cards.forEach((card, index) => {
      const tier = this.page * PAGE_SIZE + index + 1, reward = PASS_REWARDS[tier - 1], exists = !!reward;
      for (const object of [card.icon, card.quantity, card.claim, card.marker, card.tier]) object.setVisible(exists);
      card.claim.setEnabled(false);
      if (!reward) return;
      // Leaves use the actual currency sprite, matching the wallet and amount below.
      if (reward.kind === 'leaves') card.icon.setTexture(artKey('leaf'), 0).setScale(2);
      else card.icon.setTexture(christmasPassRewardKey(reward.kind), '__BASE').setScale(1);
      card.quantity.setText(reward.kind === 'leaves' ? `🍃 ${reward.amount}` : `x${reward.amount}`);
      const claimed = pass.claimed.includes(tier), unlocked = passTierUnlocked(pass, tier);
      const canClaim = tier * PASS_XP_PER_TIER <= committed && claimPassTier(state, tier) !== state;
      card.claim.setText(claimed ? words.claimed : !unlocked ? words.locked : canClaim ? words.claim
        : tier * PASS_XP_PER_TIER > committed ? words.pending : words.storageFull).setEnabled(canClaim);
      card.marker.setTexture(PASS_TIER_MARKER_KEY, unlocked ? 'unlocked' : 'locked');
      card.tier.setText(String(tier));
    });
  }
}
