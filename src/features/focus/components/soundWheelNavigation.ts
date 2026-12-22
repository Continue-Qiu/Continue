export function nearestSoundWheelIndex(scrollLeft: number, snapPoints: readonly number[]): number {
  let nearest = 0;
  for (let index = 1; index < snapPoints.length; index++) {
    if (Math.abs(scrollLeft - snapPoints[index]) < Math.abs(scrollLeft - snapPoints[nearest])) {
      nearest = index;
    }
  }
  return nearest;
}

export function getSoundWheelKeyIndex(key: string, current: number, count: number): number | null {
  if (count === 0) return null;
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowUp':
      return Math.max(0, current - 1);
    case 'ArrowRight':
    case 'ArrowDown':
      return Math.min(count - 1, current + 1);
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}
