import { benchmarkLargeLibrary } from './large.ts';

const sizesArg = process.argv.find((argument) => argument.startsWith('--sizes='));
const sizes = sizesArg
  ? sizesArg.slice('--sizes='.length).split(',').map((value) => Number(value.trim())).filter((value) => Number.isInteger(value) && value > 0)
  : [1000, 10000, 50000];
const queriesArg = process.argv.find((argument) => argument.startsWith('--queries='));
const queries = queriesArg ? Number(queriesArg.slice('--queries='.length)) : 5;
if (sizes.length === 0) {
  console.error('Usage: node benchmarks/rag/benchmark-large.ts [--sizes=1000,10000,50000] [--queries=5]');
  process.exit(1);
}

console.log('Host JS reference scan (384-dim Float32 vectors, 32 clusters).');
console.log('This measures the JS fallback path and memory footprint; native sqlite-vec parity must be measured in the app benchmark.');
const results = sizes.map((chunks) => benchmarkLargeLibrary({ chunks, queries }));
console.log(JSON.stringify(results.map((result) => ({
  chunks: result.chunks,
  vectorMB: Math.round((result.vectorBytes / 1024 / 1024) * 100) / 100,
  buildMs: Math.round(result.buildMs),
  medianQueryMs: Math.round(result.medianQueryMs * 100) / 100,
  p95QueryMs: Math.round(result.p95QueryMs * 100) / 100,
  maxQueryMs: Math.round(result.maxQueryMs * 100) / 100,
  heapDeltaMB: Math.round(result.heapDeltaMB * 100) / 100,
  recommendation: result.recommendation,
})), null, 2));
