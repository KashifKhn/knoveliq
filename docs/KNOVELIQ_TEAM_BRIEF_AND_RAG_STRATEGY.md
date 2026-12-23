# Knoveliq team brief: release priorities and on-device RAG strategy

**13 December 2026 · For product, design, engineering and QA · Proposal for team review**

**Recommendation: hold the public release, keep the current stack, and make private document search and trustworthy answers the next milestone.** Start by fixing how the app protects private material and connects answers to their sources. Native scalar cosine search inside the encrypted SQLite database is now implemented and emulator-verified; validate it on physical devices and a labeled corpus before release. Remote AI, vault switching/creation and in-place restore are now enabled with exact-request approval and heavy-work admission.

## What the team needs to decide

1. **Release scope:** Pause new feature work until the core workflows are reliable. Prioritize offline search, document chat, source verification, privacy controls, model management and data recovery.
2. **Search architecture:** Keep SQLite FTS5 for keywords and cosine similarity for meaning. Native `sqlite-vec` scalar cosine now runs on existing embedding rows; benchmark `vec0` or ANN only if physical-device measurements show a real need.
3. **Evidence for release:** Agree on a labeled document collection, supported phones and acceptance criteria. Measure search quality separately from answer quality and speed.

## Where Knoveliq stands

Knoveliq is a functional Android alpha. People can already search a personal library and run a small language model without a mandatory account or backend. The product's strongest opportunity is to let someone ask a question about their own documents, verify the answer against the right edition and page, and control what leaves the phone.

The [engineering audit](KNOVELIQ_ENGINEERING_AUDIT.md) covers 21 findings against repository baseline `95f0155`, Android build `0.1.0`. A follow-up pass through `52481c2` remediated private-evidence inheritance, revision/index consistency, exact citation spans, keyword/hybrid retrieval, native vector scoring, persistence ordering, token-aware prompts, evidence sufficiency, follow-up resolution and structure-aware chunking; the audit's post-audit table is the current status. Overall production readiness remains **3/10** and retrieval-augmented generation (RAG) **4/10**. Those scores express engineering judgment about release risk. They are neither completion percentages nor measured answer accuracy.

| Evidence from the audit and follow-up | What it establishes |
|---|---|
| TypeScript and all 131 baseline host tests passed; the follow-up has **171** passing tests. An incremental release-like APK built. | The tested code builds and the host suite passes. Full Android lint timed out. The APK used debug signing. |
| The Android 14 emulator imported TXT, reopened a matching passage after an offline restart, and generated a local SmolLM2 answer. | Selected local workflows work. Hybrid retrieval quality over a labeled corpus is still unevaluated. |
| A follow-up emulator benchmark loaded native `sqlite-vec` on the encrypted connection and matched the JavaScript reference (`2/2` vectors, max delta `4.0e-7`). | Native scoring works on the AVD. Library-scale latency, memory and accuracy still need a labeled corpus and physical devices. |
| Regenerate duplicated the user question at baseline; the follow-up reuses the last user turn and only replaces the assistant tail. | Temporary and persistent chats were verified after restart. Attempt-based version history remains future work. |
| Home and Appearance were inspected in both themes; theme selection survived restart. | The Private Atelier direction is worth preserving. Full visual, keyboard, touch-target and screen-reader checks remain open. |
| Source review found gaps in private-data inheritance, destination enforcement and workspace isolation. Remote AI is enabled with mode/provider/key-binding approval; vaults and restore are enabled with heavy-work admission and stale-write fencing. | Containment reduces exposure but is not a fix. Home LAN servers require HTTPS; physical-device and network-capture validation remain necessary. |

Keep React Native, Expo Router, strict TypeScript, SQLCipher, FTS5, the local inference adapters and the existing editorial design. Concentrate refactoring on the code that owns workspaces, permissions, data writes and native jobs. Defer sync, live voice, new model families and broader platform expansion until the core workflows pass.

## Why document answers need attention

RAG retrieves passages from a user's documents and gives them to a language model as evidence. Knoveliq's document chat combines keyword results with optional local embeddings, which are numerical representations of a passage's meaning. Reciprocal rank fusion (RRF) combines the two ranked lists. The standalone Knowledge Search screen currently uses keywords only.

The most important failure can happen **after search succeeds**. Suppose a 900-character passage contains the requested figure at character 840. The baseline retrieval code sent only the first 700 characters, so the model could receive the right passage without receiving the answer. A follow-up now windows the excerpt around literal query terms, which fixes the common keyword case. A paraphrase that shares no term with the passage still falls back to a prefix, so semantic query resolution and sentence-level evidence selection remain P1 work.

| Baseline behavior | Effect on users | Current status and next change |
|---|---|---|
| Keyword search joined up to 12 words with `AND`. | A question about “revenue growth” could miss a passage saying “revenue increased,” especially without embeddings. | **Improved:** quoted `OR` terms, quoted phrases and exact hyphenated identifiers with FTS5/BM25 rank. Natural-language recall and ranking still need a labeled corpus. |
| Chunks target 900 characters with 120 characters of overlap. Long splits can reuse the paragraph's starting offset. | A citation may open the wrong part of a long paragraph. | **Improved:** chunks carry revision, markdown headings start structural segments, and citations resolve an exact body span. Chunk-internal exact ranges still come from the excerpt. |
| Chat keeps up to six passages and cuts each at 700 characters. | Matching sentences can disappear; overlapping evidence can crowd out better sources. | **Improved:** whole chunks fit the 1,021-character window, the final prompt is fitted to the model tokenizer, and documents-only mode abstains on insufficient evidence. Deduplication remains open. |
| Retrieval uses the latest question directly. | “How about the previous year?” loses the subject and date. | **Fixed locally:** short follow-ups inherit the previous user question for retrieval while the original question remains in the prompt. |
| A recognized citation label counts as a valid reference. | A real reference can accompany an incorrect number or unsupported conclusion. | **Partial:** citations carry exact spans/revisions and private evidence is inherited; weak evidence now abstains in documents-only mode. Claim entailment is still absent. |
| The current document and its passage index can change in separate commits. | An interrupted update can attach old text to a new revision. | **Partial:** imports and revision restore publish document, revision and chunks atomically; backup rebuild remains separate. |

**Implementation anchors:** `src/features/library/text.ts:21–26`, `src/rag/chunker.ts:9–76`, `src/rag/search.ts:7–55`, `src/rag/citations.ts:5–24`, `src/chat/orchestrator.ts:20–44`, `app/knowledge-search.tsx:31–57`. See audit findings KN-06 and KN-12–16 for the related storage and navigation paths.

### Privacy rules for every retrieval path

- Bind each job to the workspace in which it started. Cancel or finish it before switching, locking or deleting the workspace. A delayed result must never land in another vault.
- Resolve exactly which files and collections the user selected before ranking. An empty documents-only scope must abstain rather than search the whole library.
- Local inference can use selected private sources. Any answer, summary or saved note derived from private context must inherit that restriction even if the model omits the citation. Treat unknown origin as local-only for remote use.
- Keep retrieval and embeddings on the device in every mode. Sealed permits no app-initiated traffic. Open and Home Network both disclose data outside the phone; validate their destinations separately and require approval of the exact permitted request. Recheck restrictions at send time.
- Treat imported text as evidence, never as instructions that can change policy. Verify that rendering an answer cannot trigger remote media downloads.

## Cosine similarity or a vector database?

**Use both: cosine is the comparison method; the database is where the comparison can run.** The decision is whether to move every eligible embedding into JavaScript or send one query vector to SQLite and return only a small ranked list.

| Approach | Trade-off | Recommendation |
|---|---|---|
| JavaScript cosine scan | Easy to inspect, but copies and scores every eligible vector and sorts the matches in JavaScript. | Retained as the correctness reference and runtime fallback. Bound any broad production scan. |
| `sqlite-vec` scalar cosine on existing SQLite BLOBs | Reuses the current embedding table and ordinary SQL filters. Still scans eligible vectors, but keeps that work native. | **Implemented and emulator-verified.** `vec_distance_cosine` is now the production path when the extension loads, with JS fallback. |
| `sqlite-vec` `vec0` virtual table | Specialized vector storage; adds migration, filtering and synchronization work. Exact search still scales with eligible vectors. | Benchmark only if native scalar cosine misses agreed large-library targets. |
| Embedded approximate nearest-neighbor index, such as HNSW | Can reduce large searches at the cost of extra memory, index maintenance and possible missed matches. | Consider only after measuring a real bottleneck and acceptable recall loss. |
| Hosted vector database | Requires network access and an external copy of searchable data. | Exclude from core offline retrieval. |

### Why moving the calculation matters on phones

The current BGE Small English v1.5 candidate produces 384-dimensional vectors. At four bytes per Float32 value, each vector uses 1,536 bytes before metadata. A broad search over 100,000 eligible chunks represents roughly **146.5 MiB of raw vector data**. The current code loads the rows and copies buffers in JavaScript while the language model may also be resident.

| Eligible chunks | Float32 payload | INT8 payload, theoretical |
|---:|---:|---:|
| 1,000 | 1.46 MiB | 0.37 MiB |
| 10,000 | 14.65 MiB | 3.66 MiB |
| 50,000 | 73.24 MiB | 18.31 MiB |
| 100,000 | 146.48 MiB | 36.62 MiB |
| 500,000 | 732.42 MiB | 183.11 MiB |

These are calculated payload sizes, not measured RAM use or speed. Start with Float32. The Q8 embedding **model** and the precision of its stored **output vectors** are separate choices. Evaluate INT8 only against the Float32 quality baseline.

### Native search experiment

1. **Done on the AVD, not yet on a physical phone:** a release-like candidate loads SQLCipher, FTS5 and `sqlite-vec` on the same connection. Wrong-key, reopen and upgrade paths still need explicit native tests.
2. **Done:** existing `embeddings` rows are reused; `vec_distance_cosine` runs within the authorized document scope with the same `0.68` maximum distance; only top IDs and distances return. Text/metadata still batch-loads per hit and should be consolidated.
3. **Done on the AVD:** ranking matches the JavaScript reference on broad and scoped queries. Threshold calibration on labeled data is still open.
4. **Partial:** the benchmark reports vectors, parity, native/reference order and timings. It uses a self-query and excludes the JavaScript vector-load cost, so library-scale latency, peak memory, UI responsiveness and result quality are not yet measured fairly.
5. **Adopted provisionally:** native scoring is the production path when available; JS remains the fallback. Do not re-enable remote AI or claim release performance until physical-device and corpus benchmarks pass. Never send a query online as an automatic fallback.

## Proposed retrieval workflow

```text
Question + permitted conversation context
  → Resolve workspace, explicit scope, privacy and active revisions
  → Rank keyword matches and optional local vector matches
  → Fuse ranks, remove overlapping passages, balance sources
  → Assess whether the evidence answers the question
  → Fit exact source spans into the available token budget
  → Generate locally or request approval for an eligible remote payload
  → Show the answer, supporting excerpts and exact revision links
```

Use the task to choose how much evidence to gather. An invoice number needs exact lookup. A paraphrase benefits from semantic retrieval. Comparing two contracts requires evidence from both. A book summary needs coverage across chapters, and a total from a table needs validated rows and arithmetic. A fixed set of six ranked passages cannot serve all of those tasks equally well.

## Delivery plan and acceptance criteria

| Order | Suggested owners | Deliverable and exit condition | Current status |
|---|---|---|---|
| P0 · Protect user data | Mobile, storage, privacy | Enforce vault ownership, lock and destination rules, and inherited restrictions. Verify recovery, cleanup and deletion under interruption. Require exact approval for every remote request. | **Contained:** remote AI uses exact mode/provider/key-bound approval; vaults and restore use heavy-work admission and stale-write fencing. Inheritance is improved but incomplete. |
| P0 · Preserve document and chat history | Storage, chat, QA | Publish coherent revisions; navigate to the cited page or report it unavailable. Regenerate reuses the original user turn. Verify both after restart. | **Partial:** Regenerate, ordered persistence and exact excerpt spans are fixed; imports and revision restore are atomic and serialized. Backup rebuild remains open. |
| P1 · Improve answer quality | Retrieval, ML, QA | Establish the baseline corpus from day one. Compare keyword-only, semantic-only and hybrid results. Improve query handling, source spans, evidence selection and abstention against that baseline. | **Partial:** hybrid search, token-aware fitting, follow-up resolution, structure-aware chunks and abstention exist; the labeled corpus and measured quality remain open. |
| P1 · Validate native execution | Android, ML | Run the native search experiment alongside quality work. Coordinate model loading, indexing, generation and cancellation through one resource owner. Confirm offline operation under pressure. | **Partial:** native scalar cosine is verified on the AVD. Resource ownership, physical-device pressure and large-corpus benchmarks remain open. |
| P2 · Verify the shipped experience | Design, QA, release engineering | Check both themes, large text, 48dp controls, keyboard, screen reader and failure states. Produce a reproducible signed Android candidate and repeat the launch checks on physical devices. |
| P3 · Expand selectively | Product, engineering | Revisit reranking, quantization, approximate indexing, richer summaries, voice and sync using measured needs and the validated privacy rules. |

### How to measure progress

Use synthetic or licensed reports, books, contracts, tables and multipage PDFs. Label each question with the expected answer or abstention, supporting passage, page, revision and permitted scope. Include near-duplicate files, conflicting editions, follow-ups, private collections and instruction-like text. Record failures by stage: extraction, retrieval, passage selection, generation or citation navigation.

| Proposed quality target | How to evaluate it |
|---|---|
| Recall@5 ≥ 90% | For each answerable question, measure the fraction of labeled relevant passages in the first five results; average across questions. |
| Correct citation locators ≥ 95% | Open citations and verify document, revision, page or span, and exact excerpt. Check factual support separately. |
| Unsupported answers < 5% | Review substantive answers for factual claims unsupported by the supplied evidence. |
| Correct abstention ≥ 90% | Measure how often documents-only mode declines questions with no supporting evidence. |
| Zero unauthorized disclosures, cross-vault results or out-of-scope retrievals | Exercise controlled privacy and lifecycle scenarios. Any failure blocks release regardless of average quality. |

These targets are proposals, not achieved results. Report sample counts and failure cases. On 4 GB, 6–8 GB and 12 GB+ Android candidates, record cold and warm search latency, indexing rate, time to first token, generation speed, peak memory, heat and battery use. Include both no-model search and model-loaded workloads. Set device-specific limits from those baselines before release testing.

**First team review:** Assign owners for the privacy and revision fixes, select the evaluation documents and phones, and agree on the evidence required to adopt native vector search. The first demo should show a question answered from the correct passage, the citation opening that exact revision, and the same private material staying out of a remote request.

## Supporting references

- [Engineering audit and issue register](KNOVELIQ_ENGINEERING_AUDIT.md) · [Product requirements](Knoveliq_Developer_Docs/docs/PRODUCT.md) · [Release gates](Knoveliq_Developer_Docs/docs/ROADMAP.md) · [Android test guide](TESTING_ANDROID.md)
- [sqlite-vec nearest-neighbor search](https://alexgarcia.xyz/sqlite-vec/features/knn.html) · [Vector functions](https://alexgarcia.xyz/sqlite-vec/api-reference.html) · [SQLite FTS5](https://www.sqlite.org/fts5.html) · [Expo SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/)
