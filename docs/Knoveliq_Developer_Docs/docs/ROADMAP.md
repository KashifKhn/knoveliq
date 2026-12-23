# Development roadmap and validation gates

**Status:** M1 emulator-verified; M2–M6 implemented in code with physical-device validation pending. Remote providers, vault switching/creation and in-place restore are enabled with exact-request approval and heavy-work admission. Start in the production Knoveliq codebase on day one. The Android app, its screens, domain logic, native adapters, migrations and automated tests evolve together. Use incremental builds of that same app for device validation and release. The milestones cover the full product roadmap; [PRODUCT](PRODUCT.md) determines which capabilities gate the first public release. Current evidence lives in the [engineering audit](../KNOVELIQ_ENGINEERING_AUDIT.md).

## Phase 1 — Production Android app

### M1 — Production foundation and first usable workflow

Create the real app with native Android development and release-like builds, strict TypeScript, reproducible configuration and a lockfile. Add the four-tab navigation, locally bundled assets, and shared components for both themes from the supplied Stitch PNGs. Build the persistent storage and migration path, key handling, job ownership and default-deny network policy as part of the first workflow.

The first usable workflow runs from **onboarding → skip model setup → import a TXT file → index it into encrypted storage → search for a known term → open the matching text → restart and see the same library**. Implement the route, actual import and persistence, indexing state, and search result together. Verify empty, invalid-file and interrupted-import states. Remaining tab features enter through the milestones below.

### Feature milestones

Dependencies determine when workflows can be integrated. Work on independent milestones can overlap once their shared interfaces exist. For each feature, connect the native screen and its interaction states to the use case, real data, policy and native adapters; verify the complete user journey on Android before marking it done.

| Milestone | Production workflow | Acceptance |
|---|---|---|
| M1 Foundation and first use | App shell, both themes, account-free onboarding, encrypted workspace, TXT import and keyword search | Complete the M1 workflow offline with neither model type installed; restart retains library and results (FR-01, FR-09, FR-16–18, partial) |
| M2 Models and general chat | Compatibility → verified model download → local general chat → stream/stop/edit/regenerate → reopen or delete. Includes installed/discover, model details, interrupted downloads and model removal. | Exercise real install, checksum failure, cancel, unload and switch on physical Android; verify chat state and actual model metadata after restart (FR-02–05, FR-12, FR-18) |
| M3 Library and sources | Picker/share → review → import text PDF, TXT or Markdown → collection membership → keyword indexing → search or open original. Includes details, unlink vs delete, dedupe and cancel/retry/reindex. | Verify scoped results without models, valid page/section locators, encrypted-original viewing, and recovery from malformed or interrupted imports (FR-06–09, FR-11, FR-16, FR-18) |
| M4 Grounded chat | Choose sources and grounding → retrieve local evidence → stream answer → inspect citation → navigate to original location → return to chat. | Verify hybrid retrieval, scope isolation, correct revision/page/excerpt, missing-evidence abstention and stale/deleted sources (FR-03, FR-09–11, FR-14, FR-18) |
| M5 Providers and privacy | Configure one provider with a user-supplied key → switch model → inspect the exact payload and endpoint → keep offline or send this request → record actual destination. Ship Home network if validated. | Verify no app traffic in Sealed, no transfer on denial, no restricted material after a model switch, approval invalidation on changes, and safe handling of provider errors (FR-05, FR-13–14) |
| M6 Data, settings and release candidates for optional features | Temporary chats, theme/system and accessibility settings, storage, basic export, delete-all, about/licenses. Integrate candidate OCR, offline push-to-talk/read-aloud and additional formats with real screens and adapters. | Verify temporary data stays out of durable history, export/delete behavior survives restart, and optional features meet device, privacy and quality checks before enabling them (FR-15–18) |
| M7 Public Android release | Run release acceptance on the integrated app; resolve supported devices, build reproducibility, store disclosures and licenses. | All applicable launch gates below pass, including the required external provider. |

### Native validation inside the app

Add these checks as their features enter the app. Use physical Android hardware and a release-like native build; Expo Go does not validate custom modules. Record device/OS, SDK/runtime/package versions, model hash/quantization, context, threads/acceleration, corpus and repeat counts. Use licensed or synthetic test content.

| ID | Test | Pass condition / evidence |
|---|---|---|
| V1 · M2 | Local inference | Offline load, stream, cancel and unload on a verified small GGUF; repeated runs without crash; capture load time, time to first token, tokens per second and peak RAM. |
| V2 · M4 | Local embeddings | Batch index and query with compatible versioned vectors; measure latency and memory; exercise model swap and cleanup. |
| V3 · M1/M4 | Encrypted storage and hybrid search | Verify correct/wrong key behavior, transactions, migrations, process death, and plaintext leakage. When vector retrieval lands, verify the full SQLCipher + FTS5 + vector setup or an encrypted fallback. |
| V4 · M3/M4 | PDF parser and encrypted original viewer | Extract locators from representative PDFs and open the managed encrypted original at the cited page. Inspect app-owned files and caches after normal use, cancellation and process death. Reject unreadable files safely. |
| V5 · M1/M4 | End-to-end offline retrieval | Import and run keyword search with neither model installed. With assets installed, import PDF → index → hybrid search → ask → cite → open correct original page. Test no-evidence abstention and recovery without exposing an incomplete index. |
| V6 · M6 | Offline OCR and voice | Test OCR page/region accuracy and failure states; test transcription latency, memory and accuracy; verify TTS requests no network during offline use. |
| V7 · M2–M6 | Lifecycle and resource limits | Repeat applicable inference, indexing and speech cycles; cancel, unload and recover; record memory trend, heat, UI responsiveness and queue behavior. |
| V8 · M4/M5 | Privacy | Observe zero app-initiated traffic during Sealed workflows with connectivity available. Against a controlled endpoint, verify the approved payload matches what is sent, local-only derivatives stay excluded and edits or destination changes invalidate approval. |
| V9 · Across milestones | iOS portability and licenses | Run native build and physical-device smoke tests before locking shared engine, storage and document interfaces. Record exact pins and confirm OS support, maintenance and redistribution rights for dependencies, assets and models. |

If a candidate fails, keep the feature marked incomplete and try an adapter fallback while independent production work continues. For example, evaluate an alternate PDF parser, encrypted local similarity search, or a smaller model/context. Core inference, retrieval, citation and privacy failures block release. iOS smoke-test access depends on macOS/Xcode and physical hardware; track untested integrations until they can be verified.

### Device matrix and metrics

Provisional Android tiers: 4GB RAM (lightweight/search-only candidate), 6GB (basic offline RAG), 8GB (primary target candidate), 12GB+ (advanced). These are physical RAM labels, not compatibility guarantees. Record chipset/GPU/available memory and OS. For iOS select supported device generations by measured capability, not RAM equivalence. Test low free storage, airplane mode, process death, permission denial, backgrounding and thermal constraints.

Choose a candidate minimum and a primary physical Android device before benchmarking. Use baseline runs from the app to set numeric limits for time to first token, peak memory, indexing and search latency, and sustained throughput over a fixed workload. Record limits and workload before release verification. For each device, record offline chat + search, search-only, or unsupported, with measured results and any failed gates. If a limit is missed, adjust the model, settings or supported tier and rerun.

Measure model size/install space, load time, time to first token, tokens/sec (exclude prompt processing or report separately), peak/resident memory, sustained memory trend, battery/thermal behavior, indexing docs/pages per minute, retrieval latency, speech latency, UI frame responsiveness and crashes. Record cold/warm runs separately (e.g. five repeated trials, median and range). Set performance thresholds based on actual devices and user experience; no unmeasured speed claims.

### Quality evaluation

Create labeled representative corpus: ordinary PDF/text, multipage layouts, exact names/numbers, paraphrases, no-answer questions, conflicting document versions, scoped/private data and instruction-like text. Ground truth includes supporting passage and locator. Compare keyword-only/semantic-only/hybrid, recall@k, ranking and generation quality. Proposed targets for a curated test set (not achieved results): retrieval recall@5 ≥90%, cited locator/excerpt correctness ≥95%, unsupported answer rate <5%, zero unauthorized transfers. Report denominators and failure cases; citation correctness is separate from claim entailment. Evaluate OCR and STT against known transcripts. Review thresholds after baseline; security/data-loss gates cannot be waived by average scores.

### Release acceptance checklist

- [ ] FR-01–FR-18 in PRODUCT pass on supported devices; explicit scope for conditional features.
- [ ] Airplane-mode fresh launch after setup: general chat, local import/index/search, document chat, citations, persistence and offline voice if shipped.
- [ ] With neither generation nor embedding assets installed: import, keyword indexing and scoped search with snippets work; the UI visibly labels keyword-only results.
- [ ] Network capture: no unauthorized app transfers, including SDKs/fonts/updates; remote test only after valid consent; restricted derivatives excluded.
- [ ] Encrypted DB, original files, extracted text, indexes and temporary artifacts protected; encrypted-original citation flow leaves no persistent plaintext after normal use, cancellation or process death; wrong key/recovery tests and export/delete semantics verified.
- [ ] Multi-collection dedupe, deletion vs unlink, source revision/citation behavior; process-death and interrupted job recovery.
- [ ] Download interruption, checksum failure, low storage/RAM/heat, cancellation, unavailable model, provider timeout/rate limit and permissions handled gracefully.
- [ ] Retrieval and citation corpus evaluated; known unsupported cases honestly reported; no invented citations; quality targets reviewed.
- [ ] Both themes on physical phones; contrast, 48dp targets, font scaling, screen readers, keyboard, reduced motion and error states tested.
- [ ] Release build reproducible, secrets excluded, dependency/model inventory and notices complete; Android target/store requirements and current provider terms verified before publishing.
- [ ] No unresolved critical security, privacy, data loss, crash or citation-integrity defects. Name/trademark/domain/store checks completed or explicitly resolved.

## Later feature milestones

Deliver these in the same Knoveliq codebase. Order work within a group by user needs and dependencies; acceptance applies to the entire workflow in both themes. These groups are part of the product plan, with release placement governed by PRODUCT.

| Area | End-to-end feature work | Acceptance |
|---|---|---|
| Document and chat management | More formats and camera OCR with review; highlights/bookmarks; pins/archive/tags and chat search; saved prompts/answers and richer export | Open exact format-specific locators; changes persist after restart; reindex, delete and unsupported states preserve data integrity |
| Study and personalization | Source-grounded summaries → saved notes; flashcards → review; quizzes → results; personas and inspectable opt-in memory | Show evidence, persist real progress, support edit/delete and preserve source restrictions |
| Models, providers and voice | More models/providers and private endpoints; capability-aware settings and reranking; richer transcription, multilingual, hands-free and multimodal flows as engines allow | Show actual execution destination and capabilities, enforce approvals, verify cancellation and device budgets |
| Privacy and portability | App lock, encrypted backup/restore, local audit history, optional encrypted device sync | Verify lock/recovery, wrong-key and interrupted restore/sync behavior, and provenance remains intact |
| Advanced workspace | Model comparison, branching, knowledge graph, desktop companion, widgets and user-approved workflows | Preserve session and source links, permission boundaries and clear behavior when a capability is unavailable |
| Public iOS | Ship the shared app with validated native engines, platform storage, lifecycle, permissions, audio and accessibility | Repeat the supported core workflows and release checks on physical iOS hardware |

## Risk and change control

| Risk | Mitigation |
|---|---|
| Native integration incompatibility | Pin tested matrix; narrow adapters and native smoke tests |
| Device resource limits | Small model, bounded context, serialized jobs, search-only fallback |
| Encrypted hybrid storage conflict | Combined native integration test in Knoveliq; encrypted fallback |
| PDF/OCR/citation fidelity | Representative corpus, native fallback, truthful format limitations |
| Leakage through history or SDK | Central policy, provenance, exact approvals, network regression tests |
| Scope creep | PDF/text first, release gates; deferred feature table in PRODUCT |
| Competition | Test actual task success and user trust, not novelty claims |
| Licensing, name and platform rules | Review before distribution; no assumptions about legal clearance |

For each major change record date, decision ID, alternatives, evidence, outcome and revisit condition in the owning document. Avoid separate speculative ADR files until necessary. No staffing, dates or measured results have been assumed.
