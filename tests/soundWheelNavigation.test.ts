import { describe, expect, it } from 'vitest';
import { SOUND_PRESETS } from '@/domain/constants/presets';
import { getSoundWheelKeyIndex, nearestSoundWheelIndex } from '@/features/focus/components/soundWheelNavigation';

describe('sound wheel', () => {
  it('finds the nearest slide across the full preset list, including fractional snaps', () => {
    const snapPoints = SOUND_PRESETS.map((_, i) => i * 192.5);
    snapPoints.forEach((point, index) => {
      expect(nearestSoundWheelIndex(point - 10, snapPoints)).toBe(index);
      expect(nearestSoundWheelIndex(point + 10, snapPoints)).toBe(index);
    });
    expect(nearestSoundWheelIndex(0, [0, 150, 300])).toBe(0);
    expect(nearestSoundWheelIndex(225, [0, 150, 300])).toBe(1);
    expect(nearestSoundWheelIndex(226, [0, 150, 300])).toBe(2);
  });

  it('allows keyboard navigation to every preset without passing either boundary', () => {
    const count = SOUND_PRESETS.length;
    for (let cursor = 0; cursor < count; cursor++) {
      expect(getSoundWheelKeyIndex('ArrowRight', cursor, count)).toBe(Math.min(cursor + 1, count - 1));
      expect(getSoundWheelKeyIndex('ArrowLeft', cursor, count)).toBe(Math.max(cursor - 1, 0));
    }
    expect(getSoundWheelKeyIndex('ArrowDown', 2, count)).toBe(3);
    expect(getSoundWheelKeyIndex('ArrowUp', 2, count)).toBe(1);
    expect(getSoundWheelKeyIndex('Home', count - 1, count)).toBe(0);
    expect(getSoundWheelKeyIndex('End', 0, count)).toBe(count - 1);
    expect(getSoundWheelKeyIndex('Enter', 0, count)).toBeNull();
    expect(getSoundWheelKeyIndex(' ', 0, count)).toBeNull();
    expect(getSoundWheelKeyIndex('Tab', 0, count)).toBeNull();
  });
});
