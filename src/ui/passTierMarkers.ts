import type Phaser from 'phaser';

export const PASS_TIER_MARKER_KEY = 'christmasPass:tierCircle';
const SIZE = 24;

/** Native UI circles: transparent corners, continuous two-pixel outlines, no atlas fragments. */
export function tierMarkerPixel(x: number, y: number, unlocked: boolean): number | null {
  const distance = (x + 0.5 - SIZE / 2) ** 2 + (y + 0.5 - SIZE / 2) ** 2;
  if (distance > 12 ** 2) return null;
  if (distance > 10 ** 2) return 0x63381f;
  return unlocked ? 0xffd16a : 0xe7b68b;
}

export function buildPassTierMarkers(textures: Phaser.Textures.TextureManager): void {
  const texture = textures.createCanvas(PASS_TIER_MARKER_KEY, SIZE * 2, SIZE);
  if (!texture) return;
  const context = texture.getContext();
  for (const [frame, unlocked] of [false, true].entries()) {
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const colour = tierMarkerPixel(x, y, unlocked);
      if (colour === null) continue;
      context.fillStyle = '#' + colour.toString(16).padStart(6, '0');
      context.fillRect(frame * SIZE + x, y, 1, 1);
    }
    texture.add(unlocked ? 'unlocked' : 'locked', 0, frame * SIZE, 0, SIZE, SIZE);
  }
  texture.refresh();
}
