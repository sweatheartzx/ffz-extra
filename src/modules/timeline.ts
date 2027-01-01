import { GAP } from '../core/shared';

// Leave timestamps and saved samples intact. Only the display scale skips pauses.
export function timeline<T extends { t: number }>(points: T[], left: number, right: number) {
  const width = Math.max(0, right - left);
  let duration = 0,
    count = 0;
  for (let i = 1; i < points.length; i++) {
    const delta = points[i].t - points[i - 1].t;
    if (delta > GAP) count++;
    else duration += delta;
  }
  const gapWidth = count ? (duration ? Math.min(18, (width * 0.32) / count) : width / count) : 0;
  const scale = duration ? (width - gapWidth * count) / duration : 0;
  const positions = new Map<T, number>();
  const breaks: { center: number; duration: number }[] = [];
  let pos = points.length === 1 ? left + width / 2 : left;
  for (const [i, p] of points.entries()) {
    if (i) {
      const delta = p.t - points[i - 1].t;
      if (delta > GAP) {
        breaks.push({ center: pos + gapWidth / 2, duration: delta });
        pos += gapWidth;
      } else pos += delta * scale;
    }
    positions.set(p, pos);
  }
  function x(p: T) {
    return positions.get(p)!;
  }
  function nearest(px: number) {
    let low = 0,
      high = points.length - 1;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (x(points[mid]) < px) low = mid + 1;
      else high = mid;
    }
    const before = points[low - 1],
      after = points[low];
    return before && px - x(before) < x(after) - px ? before : after;
  }
  function hit(px: number) {
    const gap = breaks.find((b) => Math.abs(px - b.center) < gapWidth * 0.34);
    return gap ? { gap } : { point: nearest(px) };
  }
  return { x, breaks, gapWidth, nearest, hit };
}
