import { normalizeHistogram } from '../../shared/utils';

export function calculateLuminanceHistogram(
  pixelData: Uint8Array,
  width: number,
  height: number
): { histogram: number[]; avgLuminance: number } {
  const histogram = new Array(256).fill(0);
  let totalLuminance = 0;
  const pixelCount = width * height;

  for (let i = 0; i < pixelData.length; i += 4) {
    const r = pixelData[i];
    const g = pixelData[i + 1];
    const b = pixelData[i + 2];

    const luminance = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    const clampedLuminance = Math.max(0, Math.min(255, luminance));

    histogram[clampedLuminance]++;
    totalLuminance += clampedLuminance;
  }

  const avgLuminance = pixelCount > 0 ? totalLuminance / pixelCount : 0;

  return { histogram, avgLuminance };
}

export { normalizeHistogram };
