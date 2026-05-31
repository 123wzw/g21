export type HashAlgorithm = 'ahash' | 'dhash';

export function calculateAverageHash(
  pixelData: Uint8Array,
  width: number,
  height: number,
  hashSize: number = 8
): string {
  const sampleWidth = hashSize;
  const sampleHeight = hashSize;

  const grayscale: number[] = [];

  for (let y = 0; y < sampleHeight; y++) {
    for (let x = 0; x < sampleWidth; x++) {
      const srcX = Math.floor((x / sampleWidth) * width);
      const srcY = Math.floor((y / sampleHeight) * height);
      const srcIdx = (srcY * width + srcX) * 4;

      const r = pixelData[srcIdx] || 0;
      const g = pixelData[srcIdx + 1] || 0;
      const b = pixelData[srcIdx + 2] || 0;

      const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      grayscale.push(gray);
    }
  }

  const sum = grayscale.reduce((a, b) => a + b, 0);
  const avg = sum / grayscale.length;

  let hash = '';
  for (const gray of grayscale) {
    hash += gray >= avg ? '1' : '0';
  }

  return hash;
}

export function calculateDifferenceHash(
  pixelData: Uint8Array,
  width: number,
  height: number,
  hashSize: number = 8
): string {
  const sampleWidth = hashSize + 1;
  const sampleHeight = hashSize;

  const grayscale: number[] = [];

  for (let y = 0; y < sampleHeight; y++) {
    for (let x = 0; x < sampleWidth; x++) {
      const srcX = Math.floor((x / sampleWidth) * width);
      const srcY = Math.floor((y / sampleHeight) * height);
      const srcIdx = (srcY * width + srcX) * 4;

      const r = pixelData[srcIdx] || 0;
      const g = pixelData[srcIdx + 1] || 0;
      const b = pixelData[srcIdx + 2] || 0;

      const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      grayscale.push(gray);
    }
  }

  let hash = '';
  for (let y = 0; y < sampleHeight; y++) {
    for (let x = 0; x < sampleWidth - 1; x++) {
      const idx = y * sampleWidth + x;
      const nextIdx = idx + 1;
      hash += grayscale[idx] >= grayscale[nextIdx] ? '1' : '0';
    }
  }

  return hash;
}

export function calculateImageHash(
  pixelData: Uint8Array,
  width: number,
  height: number,
  algorithm: HashAlgorithm = 'ahash',
  hashSize: number = 8
): string {
  if (algorithm === 'dhash') {
    return calculateDifferenceHash(pixelData, width, height, hashSize);
  }
  return calculateAverageHash(pixelData, width, height, hashSize);
}

export function hammingDistance(hash1: string, hash2: string): number {
  if (hash1.length !== hash2.length) {
    return Math.max(hash1.length, hash2.length);
  }

  let distance = 0;
  for (let i = 0; i < hash1.length; i++) {
    if (hash1[i] !== hash2[i]) {
      distance++;
    }
  }

  return distance;
}

export function calculateSimilarity(hash1: string, hash2: string): number {
  const distance = hammingDistance(hash1, hash2);
  const maxDistance = hash1.length;
  return 1 - distance / maxDistance;
}

export function isKeyFrame(
  currentHash: string,
  previousHash: string,
  threshold: number = 0.85
): { isKey: boolean; similarity: number } {
  if (!previousHash) {
    return { isKey: true, similarity: 1 };
  }

  const similarity = calculateSimilarity(currentHash, previousHash);
  return {
    isKey: similarity < threshold,
    similarity,
  };
}
