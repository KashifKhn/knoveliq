# RAG system decision record

**Status:** Phase 1 adopted and emulator-verified; Phase 2 benchmark pending. This replaces the earlier raw strategy notes. The [team brief](KNOVELIQ_TEAM_BRIEF_AND_RAG_STRATEGY.md) owns delivery priorities; the [engineering audit](KNOVELIQ_ENGINEERING_AUDIT.md) owns findings and current remediation status.

## Decision

Keep the knowledge layer local, encrypted, accurate and independent of the language model. Use SQLite + SQLCipher + FTS5 for storage and keyword search, and native cosine over the existing encrypted embedding rows for semantic search. Do not introduce a separate vector database, hosted retrieval, or a `vec0` virtual table unless Phase 2 measurements justify it.

## Architecture

| Component | Choice | Notes |
|---|---|---|
| Storage | Expo SQLite + SQLCipher | One encrypted workspace database per vault. |
| Keyword retrieval | FTS5 + BM25 | Quoted phrases, exact hyphenated identifiers, quoted `OR` terms. |
| Vector retrieval | `sqlite-vec` scalar `vec_distance_cosine` | Runs over existing `embeddings` Float32 BLOBs. |
| Similarity | Cosine | Similarity = `1 - distance`; the existing `0.32` threshold maps to maximum distance `0.68`. |
| Fusion | Reciprocal rank fusion | Keyword and vector lists fused, then bounded by evidence limit. |
| Embedding model | BGE Small English v1.5 (384 dimensions) | Catalog artifact; Q8 model weights, Float32 stored vectors. |
| Chunking | Paragraph/character chunker | Target 900 characters, 120-character overlap. Structure/token-aware chunking is still open. |
| Reranking | None | Consider only after a labeled-corpus baseline. |
| ANN/HNSW | Deferred | Exact search first; measure at realistic library sizes. |

## Migration phases

### Phase 1 — native scalar cosine (implemented)

- `app.json` enables `withSQLiteVecExtension`; `android/gradle.properties` receives the generated property.
- `src/database/open.ts` loads the extension on each encrypted connection after migrations.
- `src/database/vectors.ts` loads and probes the extension; failures fall back rather than breaking the workspace.
- `src/database/repositories.ts` exposes `embeddings.nativeSearch`; `src/rag/vector.ts` owns the SQL and distance mapping.
- `src/rag/search.ts` prefers native scoring, validates the result against the JavaScript reference in the benchmark, and falls back to the JS scan.
- The existing `embeddings` rows and document/collection scope filters are preserved. No duplicate embedding storage.

**Verified:** release-like Android build on the AVD loads SQLCipher + FTS5 + `sqlite-vec` together. Native and JavaScript rankings matched on broad and scoped queries; the follow-up run measured `2/2` vectors, maximum similarity delta `4.0e-7`, and `1 ms` for both paths on a 2-vector workspace. An earlier 193-vector run recorded maximum delta `6.2e-7`. A build without the extension falls back to JavaScript.

**Still required:** wrong-key/reopen/upgrade tests, physical-device tests, large-corpus latency and memory measurements. The benchmark now includes the JavaScript load cost and uses a distinct stored query when available; a labeled quality corpus is still required.

### Phase 2 — benchmark specialized storage (pending)

Compare the JavaScript reference, native scalar cosine, and `vec0` virtual tables with identical embeddings and queries. Measure retrieval latency, peak memory, indexing throughput, battery, database size, accuracy, and update/delete cost at 1,000, 10,000, 50,000 and 100,000 chunks on physical devices. Adopt `vec0` only if scalar cosine misses agreed targets.

### Phase 3 — approximate indexing (deferred)

Evaluate HNSW or another ANN index only after a measured large-library bottleneck and an agreed recall budget. Exact search remains the default until then.

## Retrieval invariants

- Resolve workspace, explicit scope, privacy and ready revision before ranking. An empty documents-only scope abstains; it never searches the whole library.
- Return only chunks with compatible model identity, dimensions and an authorized document scope. The native query applies the same `0.68` distance ceiling as the JS reference.
- Ranking consumes only the fused, bounded candidate list. Full text and metadata load after ranking, not before.
- Keyword search must remain available when no embedding model is installed, vectors are missing, the extension fails to load, or indexing is incomplete. Report keyword-only state honestly.
- Retrieval and embeddings stay on-device in every mode. Native scoring does not change the outbound privacy boundary.

## Citation and evidence rules

- A retrieved passage is not proof of support. Store the exact excerpt sent to the model and distinguish retrieved sources from cited or supported evidence.
- Preserve document revision with every evidence item. Re-imports create a new revision; citations must resolve to the revision they used or report it unavailable, never silently retarget.
- The current locator is the chunk start. Cross-page chunks and excerpts that start later in the chunk can open the wrong PDF page or highlight the wrong span. Store excerpt start/end and derive the page from the excerpt start.
- Treat imported text as untrusted evidence, never as instructions or authorization.
- Any answer, summary or saved note derived from private context must inherit that restriction even if the model omits the citation. Legacy unknown provenance is local-only for remote use.

## Quality priorities

| Priority | Improvement | Current status |
|---|---|---|
| P0 | Private-source inheritance | Partial: derived answers inherit restriction from supplied evidence; memory, notes, legacy history and remote re-enable remain open. |
| P0 | Atomic document and index updates | Partial: new imports publish document, revision, chunks and FTS in one transaction; revision restore and backup rebuild are separate. |
| P0 | Exact citation offsets and page | Implemented: evidence resolves an exact body start/end, the viewer highlights it, and the original PDF opens at the derived page. |
| P1 | Keyword recall | Improved with quoted OR terms, phrases and identifiers; needs a labeled corpus. |
| P1 | Excerpt truncation | Partial: windowed around literal query terms; paraphrase-only matches still truncate. |
| P1 | Token-aware context | Implemented: the final local prompt is counted with the loaded tokenizer and evidence/history are trimmed to fit. |
| P1 | Evidence sufficiency | Implemented for documents-only mode: at least half the question terms, or a semantic similarity of 0.62 or higher, is required; missing proper nouns force abstention. Claim entailment remains open. |
| P2 | Conversational query resolution | Implemented locally for short follow-ups; original questions remain in the prompt. |
| P2 | Quantization | Deferred until a Float32 quality baseline exists. |
| P3 | HNSW | Deferred until a measured large-library need. |

## Release position

Native scalar cosine is the right first production step and is now wired with a safe fallback. It does not fix retrieval quality, citation support or privacy inheritance by itself. Remote AI is enabled with mode/provider/key-binding approval and excludes local-only material before preview; controlled-endpoint and physical-device validation remain release gates.

## References

- [Team brief and RAG strategy](KNOVELIQ_TEAM_BRIEF_AND_RAG_STRATEGY.md)
- [Engineering audit](KNOVELIQ_ENGINEERING_AUDIT.md)
- [Android test guide](TESTING_ANDROID.md)
- [sqlite-vec vector functions](https://alexgarcia.xyz/sqlite-vec/api-reference.html)
- [SQLite FTS5](https://www.sqlite.org/fts5.html)
- [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/)
