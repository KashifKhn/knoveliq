export type LargeBenchmarkOptions = {
  chunks: number;
  dim?: number;
  queries?: number;
  seed?: number;
  limit?: number;
  threshold?: number;
};

export type LargeBenchmarkResult = {
  chunks: number;
  dim: number;
  queries: number;
  vectorBytes: number;
  buildMs: number;
  medianQueryMs: number;
  p95QueryMs: number;
  maxQueryMs: number;
  heapDeltaMB: number;
  topChunkIds: number[];
  recommendation: 'exact-search' | 'consider-vec0' | 'consider-ann';
};

function prng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function unitVector(values: Float32Array): Float32Array {
  let length = 0;
  for (let index = 0; index < values.length; index += 1) length += values[index]! * values[index]!;
  const scale = length > 0 ? 1 / Math.sqrt(length) : 0;
  for (let index = 0; index < values.length; index += 1) values[index] = values[index]! * scale;
  return values;
}

function randomUnit(random: () => number, dim: number): Float32Array {
  const values = new Float32Array(dim);
  for (let index = 0; index < dim; index += 1) values[index] = random() * 2 - 1;
  return unitVector(values);
}

function percentile(samples: readonly number[], fraction: number): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))]!;
}

export function benchmarkLargeLibrary(options: LargeBenchmarkOptions): LargeBenchmarkResult {
  const dim = options.dim ?? 384;
  const queries = options.queries ?? 5;
  const limit = options.limit ?? 12;
  const threshold = options.threshold ?? 0.32;
  const random = prng(options.seed ?? 42);
  const clusters = 32;
  const centers = Array.from({ length: clusters }, () => randomUnit(random, dim));

  const buildStarted = process.hrtime.bigint();
  const heapBefore = process.memoryUsage().heapUsed;
  const vectors: Float32Array[] = new Array(options.chunks);
  for (let index = 0; index < options.chunks; index += 1) {
    const center = centers[index % clusters]!;
    const vector = new Float32Array(dim);
    for (let coordinate = 0; coordinate < dim; coordinate += 1) {
      vector[coordinate] = center[coordinate]! + (random() * 2 - 1) * 0.15;
    }
    vectors[index] = unitVector(vector);
  }
  const buildMs = Number(process.hrtime.bigint() - buildStarted) / 1e6;
  const heapAfterBuild = process.memoryUsage().heapUsed;

  const timings: number[] = [];
  let topChunkIds: number[] = [];
  for (let queryIndex = 0; queryIndex < queries; queryIndex += 1) {
    const center = centers[queryIndex % clusters]!;
    const query = new Float32Array(dim);
    for (let coordinate = 0; coordinate < dim; coordinate += 1) {
      query[coordinate] = center[coordinate]! + (random() * 2 - 1) * 0.1;
    }
    unitVector(query);
    const started = process.hrtime.bigint();
    const hits: { index: number; similarity: number }[] = [];
    for (let index = 0; index < vectors.length; index += 1) {
      const vector = vectors[index]!;
      let similarity = 0;
      for (let coordinate = 0; coordinate < dim; coordinate += 1) similarity += query[coordinate]! * vector[coordinate]!;
      if (similarity >= threshold) hits.push({ index, similarity });
    }
    hits.sort((left, right) => right.similarity - left.similarity || left.index - right.index);
    topChunkIds = hits.slice(0, limit).map((hit) => hit.index);
    timings.push(Number(process.hrtime.bigint() - started) / 1e6);
  }
  const heapDeltaMB = (heapAfterBuild - heapBefore) / 1024 / 1024;
  const medianQueryMs = percentile(timings, 0.5);
  const p95QueryMs = percentile(timings, 0.95);
  const vectorBytes = options.chunks * dim * 4;
  let recommendation: LargeBenchmarkResult['recommendation'] = 'exact-search';
  if (p95QueryMs > 500 || vectorBytes > 256 * 1024 * 1024) recommendation = 'consider-ann';
  else if (p95QueryMs > 150 || options.chunks >= 50000) recommendation = 'consider-vec0';

  return {
    chunks: options.chunks,
    dim,
    queries,
    vectorBytes,
    buildMs,
    medianQueryMs,
    p95QueryMs,
    maxQueryMs: Math.max(0, ...timings),
    heapDeltaMB,
    topChunkIds,
    recommendation,
  };
}
