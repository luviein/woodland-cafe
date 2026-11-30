import { expect, it } from 'vitest';
import { tierMarkerPixel } from './passTierMarkers';

it('draws symmetrical circles with transparent corners and an opaque centre over the rail', () => {
  for (const unlocked of [false, true]) {
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      const pixel = tierMarkerPixel(x, y, unlocked);
      expect(pixel).toBe(tierMarkerPixel(23 - x, y, unlocked));
      expect(pixel).toBe(tierMarkerPixel(x, 23 - y, unlocked));
      if ((x + 0.5 - 12) ** 2 + (y + 0.5 - 12) ** 2 > 144) expect(pixel).toBeNull();
    }
    expect(tierMarkerPixel(0, 0, unlocked)).toBeNull();
    expect(tierMarkerPixel(0, 11, unlocked)).not.toBeNull();
    expect(tierMarkerPixel(11, 11, unlocked)).not.toBeNull();
  }
});
