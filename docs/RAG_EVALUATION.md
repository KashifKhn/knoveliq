# RAG evaluation harness

`npm run eval:rag` runs a small, deterministic lexical retrieval and abstention check over a synthetic corpus. It is a regression harness, not a measurement of production answer quality.

## What it covers

- Chunking and locator extraction (`chunkText`, `chunkExcerpt`).
- Keyword query construction (`keywordQuery`).
- Top-1/top-3 document recall against a labelled synthetic corpus.
- Locator correctness: the excerpt must contain the expected source phrase.
- Documents-only sufficiency and abstention, including an unknown entity and a no-answer question.
- The corpus includes instruction-like imported text; the harness only retrieves it and does not execute it.

## Current results

The corpus has 6 documents and 10 questions (8 answerable, 2 no-answer). The harness currently reports:

- recall@1: 1.00
- recall@3: 1.00
- locator correctness: 1.00
- abstention accuracy: 1.00

CI fails if recall@3 or locator correctness falls below 0.90, or abstention falls below 1.00.

## What it does not cover

- Native `sqlite-vec` semantic retrieval. That is covered by the in-app vector benchmark and the native/JS parity check.
- BM25 ranking from the production FTS query. The host harness uses a simple term-overlap baseline so it can run without SQLite.
- Generation entailment: whether a model answer is actually supported by the cited excerpt. This still requires a labelled corpus, installed models and physical-device runs.
- OCR/STT accuracy, long documents, large libraries, or multilingual content.
- Performance. Use the in-app Device benchmark and the physical-device release pass for latency, RSS, thermal and battery measurements.

## Extending it

Add documents and questions to `benchmarks/rag/corpus.ts`. Each answerable question names the expected `documentId` and one or more phrases that must appear in the located excerpt. No-answer questions use `documentId: null`. Keep the corpus deterministic and synthetic; do not commit private or licensed content.

When a labelled generation corpus exists, add a separate evaluation that records answer support and unsupported-answer rate. Do not merge that score with the lexical metrics above.

## Production position

The product targets in ROADMAP (recall@5 >= 90%, cited locator/excerpt correctness >= 95%, unsupported answer rate < 5%) remain targets, not achieved production claims. Generation quality and entailment must be measured on supported physical devices before publishing quality claims.
