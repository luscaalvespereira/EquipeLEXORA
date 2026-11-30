// Métricas descritivas e de recuperação (alinhadas ao módulo python/lexora_offline/evaluate.py)

export function wilsonInterval95(
  successes: number,
  count: number,
  z = 1.96
): [number, number] | null {
  if (count <= 0) return null;
  const p = successes / count;
  const denominator = 1 + (z * z) / count;
  const center = (p + (z * z) / (2 * count)) / denominator;
  const half =
    (z * Math.sqrt((p * (1 - p)) / count + (z * z) / (4 * count * count))) / denominator;
  return [
    Number(Math.max(0, center - half).toFixed(4)),
    Number(Math.min(1, center + half).toFixed(4))
  ];
}

export function nearestRankPercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;
  const ordered = [...values].sort((a, b) => a - b);
  const idx = Math.max(0, Math.ceil(percentile * ordered.length) - 1);
  return ordered[idx];
}

export function computeRecallAtK(expectedRefs: string[], retrievedRefs: string[], k = 5): number {
  if (expectedRefs.length === 0) return 1;
  const expectedSet = new Set(expectedRefs);
  const topK = new Set(retrievedRefs.slice(0, k));
  let hits = 0;
  for (const ref of expectedSet) {
    if (topK.has(ref)) hits++;
  }
  return hits / expectedSet.size;
}

export function computeMrrAtK(expectedRefs: string[], retrievedRefs: string[], k = 5): number {
  if (expectedRefs.length === 0) return 1;
  const expectedSet = new Set(expectedRefs);
  const topK = retrievedRefs.slice(0, k);
  for (let i = 0; i < topK.length; i++) {
    if (expectedSet.has(topK[i])) {
      return 1 / (i + 1);
    }
  }
  return 0;
}
