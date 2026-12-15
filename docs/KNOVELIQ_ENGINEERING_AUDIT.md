# Knoveliq — Engineering Audit

**Verdict: not production-ready. The local-only pilot is a defensible containment posture, but it is not a release. Do not re-enable remote providers, Home mode, vault switching, or in-place restore without closing the P0 findings below.**

| Item | Value |
|---|---|
| Repository | `/home/zarqan-khn/mycoding/myprojects/knoveliq` |
| Baseline audit | `f326211` (`fix(ui): theme privacy, backup and erase confirmations`) |
| Remediation HEAD | `e9b8bd9` (`docs(audit): record remediation and current release status`) |
| App artifact | Release-like APK, `app.knoveliq.mobile` `0.1.0` (versionCode `1`); baseline size 133,099,270 bytes |
| Runtime checked | Android emulator `emulator-5554` (`sdk_gphone64_x86_64`), Android `targetSdk 36` |
| Host | Node `v26.14.0`, npm `11.21.3`, JDK 21 |
| Audit date | 2026-12-15 |
| Scope | Full repository, developer docs, design reference, source, tests, generated Android config, installed APK |
| Changes made | The baseline audit was read-only. Application source was remediated afterward; see the remediation table below. Pre-existing working-tree design/asset changes were left untouched. |
| Public release | **Not approved.** The local-only pilot remains sealed; remaining blockers are listed in the remediation update. |
| Current checks | `npm run typecheck`, 196 host tests, `npm run eval:rag`, and `npm run android:smoke` pass (2026-12-15). |

**Evidence notation.** **Observed** = exercised against the installed release APK in this audit. **Confirmed in source** = deterministic code or configuration behavior, not necessarily a live incident. **Risk** = timing/device/corpus dependent and not reproduced. Historical emulator claims from the prior audit are attributed, not adopted as fresh evidence. Complexity: **S** one boundary, **M** several layers or a schema change, **L** coordinated lifecycle/data/native work; it is not a time estimate.

### Remediation update (2026-12-15)

The baseline findings below are preserved as the audit record. The repository advanced through focused remediation commits (`5536102` through the docs/tests commit that follows this update). Current status:

| Finding | Status |
|---|---|
| KA-01 private memory/persona provenance | Fixed (`e811103`); answers now inherit restriction from supplied memory/personas. |
| KA-02 remote consent/destination/key binding | Fixed in code (`3e3167d`); providers remain disabled by the local-only pilot until physical/controlled-endpoint validation. |
| KA-03 share import review + private membership | Fixed (`5891241`); share imports queue a review and membership is published in the import transaction. Observed on emulator with a private collection. |
| KA-04 late chat load | Fixed (`ea3d030`); load is epoch-guarded and merged with live turns. Observed after force-stop/reopen with exactly one new user turn. |
| KA-05/06 cancellation and AI lease | Fixed for retrieval/load/generation cancellation, safe handle replacement, generation gating, STT/OCR admission and removal unload (`0142a7e`). Stop observed during retrieval ending in “Stopped”. |
| KA-07 key/registry/wipe | Fixed to fail closed (`6eeeec4`); wipe reports failures instead of silent success. |
| KA-08 backup/restore/export | Export now uses uncapped snapshot queries; archive validation is deep; branch columns preserved; restore remains disabled by the pilot. Observed JSON export share sheet. |
| KA-09 model artifact verification | Fixed (`4ce47e7`); size/checksum verification and DB metadata reconciliation. Installed models survived restart and hybrid search remained available. |
| KA-10 import identity/derivatives | Membership is atomic; same-name files show “Updates revision N”; deletion copy discloses retained quoted passages. Observed on emulator. |
| KA-11 excerpt/page truth | Fixed (`e3b23a3`); excerpts come from the body window, page markers are stripped from reading text, and PDF page ranges are real. Observed no duplicate phrase and `pp. 1–2`. |
| KA-12 retrieval/abstention quality | Sufficiency now requires half the terms or semantic similarity ≥0.62 plus named-entity agreement; a deterministic harness and corpus were added (`b0936a3`). Observed false-positive question abstain on-device. |
| KA-13 scope preservation | Fixed (`e3b23a3`); authored scope is saved explicitly. Observed selected source preserved after reopen. |
| KA-14 durable chat mutations | Fixed (`e3b23a3`); false success paths removed and branch requires a persisted message. Save-as-note and branch observed. |
| KA-15 accessibility | Fixed muted contrast, 48 dp controls, size labels and reduced-motion dialogs (`76210e7`); observed 48 dp reading controls, persisted reduce-motion, Ivory + Larger without clipping. |
| KA-16 release artifact/CI | Signed-release config plugin, EAS config, CI and release workflows, dependency alignment, dependency disposition and notices added (`0b10f8c`). Release signing was verified with a throwaway keystore; production secrets and Play compliance remain owner tasks. |
| KA-17 app-level testing | Added release-APK smoke script/workflow and RAG harness (`70a9465`, `b0936a3`); physical-device matrix remains open. |
| KA-18 documentation/status | Updated README, project overview, roadmap, testing guide, RAG docs, release/dependency/notices docs and this remediation ledger. |
| KA-19 navigation friction | Duplicate vault-PIN row removed; provider-only links hidden in the pilot; empty/read-only surfaces still need a final design pass. |
| KA-20 effective mode labels | Fixed across Home, Settings, Privacy, Workspaces, onboarding and switcher (`5536102`). |
| KA-21 knowledge search race | Fixed per-request gate owners and abort of obsolete searches. |
| KA-22 library discoverability | Added a visible per-document actions button while keeping long-press. |
| KA-23 PIN hardening | Scrypt KDF with transparent legacy upgrade, durable throttling per vault, and verified set/wrong/correct/disable flow on the emulator. N=2^13 to keep unlock responsive; the SQLCipher key remains the real boundary. |
| KA-24 misleading labels | Fixed device-storage label, encryption wording, audit-log coverage and download outcome labels; About now distinguishes implemented vs planned voice/OCR. |
| KA-25 engine cleanup guard | Fixed in `0142a7e`. |

**Still not a public-release approval.** The local-only pilot remains the supported posture. Remaining blockers: physical Android validation (RAM, thermal, tokens/s, low-memory), production signing secrets and Play/data-safety sign-off, controlled-endpoint validation before remote/Home re-enable, restore re-enable only after a native round-trip, generation entailment on a labelled corpus, and the deferred live microphone/TTS/sync/iOS scope.

---

## Executive summary

Knoveliq is a real, coherent Android application, not a prototype shell. The release-like APK launched in 529 ms on the available emulator, opened Home, Settings, Privacy Center, Knowledge Search, Library and a PDF document, and produced no app crash in the crash buffer during this pass. The workspace is SQLCipher-encrypted, migrations are versioned, writes are serialized through one queue, imports publish documents and chunks in one transaction, FTS5 and native `sqlite-vec` cosine retrieval are wired with a JavaScript fallback, and citations carry revision/offset information. The Private Atelier visual language is visible in both themes and is consistent with the canonical design bundle.

The strongest current decision is the **local-only pilot** (`src/pilot.ts:1`). It keeps the app sealed, freezes vault switching/creation/deletion, and disables provider requests and in-place restore. That containment is why the latent remote and multi-vault defects below are not currently exploitable end to end.

The architecture is still weak where state crosses a boundary:

- **Provenance is incomplete.** A local answer can incorporate restricted memory or persona text and still be persisted as unrestricted, because the restriction flag is derived only from retrieved evidence (`useChatSession.ts:300-313`).
- **Remote consent is not bound to a provider revision.** The pending request fixes endpoint/body, but approval re-reads the key from whatever provider is current, and the gateway has no typed Home/Open destination model (`useChatSession.ts:392-456`, `gateway.ts:35-63`).
- **Chat state can be overwritten by a late load.** The initial message fetch depends on the whole workspace state and can replace optimistic or streaming messages (`useChatSession.ts:96-143,572-579`).
- **The AI resource manager does not own generation.** Only query embeddings and indexing use the gate; chat generation, benchmark, comparison, STT and OCR do not. A failed load can leave a released native handle cached (`engines/llm.ts:30-49`).
- **Key and wipe lifecycles are not fail-closed.** A missing SecureStore key is created before checking whether a database exists; a transient registry read failure is treated as “no vaults”; wipe failures are swallowed (`database/open.ts`, `database/vaults.ts`).
- **Model installation trusts filenames.** A present non-empty file is treated as installed, and launch reconciliation writes catalog metadata for it without re-verifying the digest (`models/downloader.ts`, `features/models/reconcile.ts`).
- **The extracted-text PDF viewer labels character parts as pages.** Observed on the installed APK: a PDF showed “Passage 1 of 14 · p. 1” while the passage contained page 1 and page 2 text. Knowledge Search also showed a duplicated overlapping sentence in an excerpt.

The app is worth building on. Expo, SQLite/SQLCipher, FTS5/`sqlite-vec`, and `llama.rn` are appropriate choices for this product. The work is to make the stated guarantees true at service boundaries, then prove them in the released artifact on physical hardware.

---

## Engineering scorecard

**These scores describe the baseline `f326211` artifact, not the remediation HEAD.** Use the remediation table above for current status.

0 = absent; 5 = useful with major gaps; 10 = reliable, validated and release-operable. Scores are not averaged to waive blockers.

| Category | Score /10 | Evidence and rationale |
|---|---:|---|
| Architecture | 6 | Clear modular-monolith intent, typed boundaries, replaceable engines; state/session and resource ownership are not enforceable yet (KA-01–07, KA-09). |
| Code quality | 6 | Strict TypeScript passes; small pure modules and good tests for pure logic; large stateful hooks, swallowed errors and optimistic false-success paths (KA-04, KA-05, KA-14). |
| AI infrastructure | 5 | Real local generation and embeddings behind adapters; no central lease, cancellation from queue entry, or safe handle replacement (KA-05–06, KA-09). |
| RAG implementation | 5 | FTS5 + native vector cosine + RRF + revision-aware locators; overlapping excerpts, fixed thresholds, unmeasured entailment (KA-11–12). |
| UI/UX | 7 | Distinctive, coherent Private Atelier; both themes; real states. Accessibility contrast/touch/motion gaps and misleading labels (KA-15, KA-18, KA-24). |
| Navigation | 7 | Four real tabs, protected onboarding group, deep links and detail routes work; duplicated lock/placeholder surfaces add friction (KA-19). |
| Performance | 5 | Batching, FlatList and serialized writes; no physical-device latency/thermal/RSS evidence; global engine and unbounded scans remain (KA-06, KA-12, KA-21). |
| Security | 5 | SQLCipher guard, SecureStore, single-use approval, endpoint validation, minimal permissions; debug-signed release, fast PIN hash, key/wipe gaps (KA-02, KA-07, KA-16, KA-23). |
| Privacy | 5 | Pilot is sealed, local-only evidence is filtered for remote, audit log exists; provenance, share import, mode labels and audit copy are incomplete (KA-01–03, KA-20, KA-24). |
| Data integrity | 5 | Versioned migrations, FK cascades, atomic import transaction, serialized writes; revision identity, membership, delete derivatives, restore and wipe gaps (KA-07–10). |
| Testing | 4 | 171 host tests + typecheck pass; no app E2E, native integration, security/network or performance gate (KA-17). |
| Maintainability | 6 | Sensible directory layout and reusable UI; 620-line session hook, 666-line chat screen, duplicated settings paths (KA-04, KA-14, KA-19). |
| Documentation | 5 | Excellent product/architecture intentions and a real testing guide; status, privacy and capability claims drift from implementation (KA-18, KA-24). |
| Production readiness | 3 | No store-signed artifact, no CI, no physical-device matrix, no dependency-disposition record, no license file, unresolved P0 issues (KA-16–18). |

---

## System assessment

| Layer | What exists and should be preserved | What must change |
|---|---|---|
| App shell and navigation | Expo Router, protected onboarding stack, four custom-themed tabs, deep links. | Keep file routing; bind navigation and services to an immutable vault session rather than React remounts. |
| Storage | One SQLCipher DB per vault, `PRAGMA cipher_version` guard, 18 migrations, FTS triggers, encrypted original BLOBs, serialized write queue. | Separate “new workspace” from “missing key”; preserve registry on read failure; make wipe observable and retryable. |
| Ingestion | Picker/share/image OCR → document + revision + chunks in one transaction; FTS sync triggers. | Make collection membership part of the same privacy commit; review shared imports; make same-name replacement explicit. |
| Retrieval | FTS5/BM25, native `sqlite-vec` cosine over encrypted vectors, JS fallback, RRF fusion, scope filters, exact evidence start/end. | Do not feed overlap-prefixed chunk text into excerpts; derive page/section labels from source metadata; measure quality. |
| AI runtime | `llama.rn` generation/embeddings, `whisper.rn` WAV STT, ML Kit OCR, token-aware prompt fitting. | One lifecycle owner for every heavyweight handle; coherent load/replace/unload; cancellation from queue entry; remove-model coordination. |
| Remote AI | One OpenAI-compatible config, exact JSON preview, SHA-256 payload digest, single-use TTL approval, endpoint allow-list, redirect refusal, local audit. | Disabled in pilot. Before re-enable: typed mode/destination, config-revision binding, Home host enforcement, key snapshot, no provider-download bypass. |
| Release | Generated Android project, bundled APK, minimal permissions, R8 rules. | Track a reproducible signing/CI pipeline, pin compatible dependencies, remove debug signing, record licenses and device evidence. |

---

## Detailed findings

**The findings below preserve the baseline `f326211` text and evidence.** Current status is in the remediation table at the top. A finding marked “Fixed” there is not a claim of public-release approval.

### KA-01 · Restricted memory and persona text can enter unrestricted persisted answers — High (latent)

- **Files:** `src/features/chats/useChatSession.ts:73-75,120-121,268-275,300-313`; `src/rag/citations.ts:5-7`; `src/database/repositories.ts:751-790`.
- **Current:** Local generation always receives `personaRef.current?.body` and every memory body, regardless of their `restricted` flag. The final answer’s `restricted` value is computed only from retrieved evidence. Personas and memories default to `restricted = 1`.
- **Expected:** A derivative inherits the strongest restriction from every input supplied to the model, not only from retrieved documents.
- **Evidence:** Confirmed in source. `buildPrompt` interpolates both values (`useChatSession.ts:268-275`); `answerRestriction` sees only evidence (`citations.ts:5-7`).
- **Root cause:** Provenance is conflated with citation/evidence rather than recorded as input lineage.
- **Impact:** An answer containing private memory/persona text is stored as unrestricted, then becomes eligible for a future remote payload, branch, note, or export. Latent while providers are disabled; a release blocker for FR-13/FR-14.
- **Recommended solution:** Classify persona/memory text per input, mark the answer restricted if any non-public input was used, and persist lineage alongside the message. Re-evaluate at payload time.
- **Alternatives:** Conservative default — treat any answer generated with restricted memory/persona as restricted until a clean remote session is started. Lower utility, easier to verify.
- **Complexity:** M. **Dependencies:** KA-02, KA-08.
- **Acceptance:** Policy and app tests prove restricted memory/persona cannot appear in an outbound payload, including branched/restored/legacy history.
- **Verification:** Synthetic restricted memory + persona, local answer, then attempt an approved remote continuation with a recording transport; assert exclusion.

### KA-02 · Remote consent, destination and mode are not one enforceable boundary — High (latent release blocker)

- **Files:** `src/privacy/gateway.ts:35-63`; `src/privacy/approval.ts:5-24`; `src/privacy/endpoint.ts:9-18`; `src/features/chats/useChatSession.ts:353-456`; `app/provideradd.tsx:82-122`; `src/models/downloader.ts:38-87`; `app/_layout.tsx:69`.
- **Current:** The gateway stores only a snapshot Boolean (`sealed`) and validates any HTTPS URL. It has no Home/Open distinction and no configured-server host check. Pending consent fixes endpoint/body, but `approveSend` re-reads the provider config and API key from the current vault (`:401-406`) without proving they match the previewed provider. One module-global approval slot serves every request. Model downloads bypass the gateway (recorded only after the fact).
- **Expected:** A typed, default-deny destination snapshot bound to mode, provider revision, endpoint, body digest, scope and expiry. Home must enforce the user’s configured private host. Downloads should be a separate explicit capability, not a side effect of provider mode.
- **Evidence:** Confirmed in source. Endpoint validation rejects credentials, public HTTP and redirects, which is positive; it does not restrict cloud hosts or bind mode.
- **Root cause:** Policy is a Boolean plus a UI decision, not a request-scoped authorization object.
- **Impact:** A changed provider/key between preview and send can authorize the wrong destination; Home can point at an arbitrary HTTPS host; a concurrent request can consume another’s approval; model downloads are not consistently auditable as the network capability they are. All latent while `LOCAL_ONLY_PILOT` is true.
- **Recommended solution:** Persist a single-use approval record containing mode, canonical endpoint, provider config revision, payload digest and expiry; refuse if any value changed; enforce Home host allow-list at transport; keep downloads as a separate, visibly labelled capability.
- **Alternatives:** Keep providers disabled for the first release and remove FR-13 from the launch contract explicitly. If remote is required, implement the typed boundary first.
- **Complexity:** L. **Dependencies:** KA-01, KA-07, KA-16.
- **Acceptance:** Controlled-endpoint tests cover mode change, config/key change, endpoint change, expiry, concurrent consumption, Home destination mismatch, and a successful exact payload.
- **Verification:** Mock/recording transport; assert exact body equality and zero transfer on every denial path.

### KA-03 · Share-sheet import bypasses review and privacy; collection placement is best-effort — High (latent)

- **Files:** `app/_layout.tsx:40-61`; `src/features/library/share.ts:10-28`; `src/features/library/useLibrary.ts:127-171`; `app/(workspace)/library.tsx:190-202`.
- **Current:** Picker import goes through a review sheet. Shared import reads the first file and imports it directly with `localOnly: false`, without review or collection choice. `confirmImport` adds collection membership in a separate call with `.catch(() => undefined)`, so a private collection membership can silently fail after the document is already committed as public.
- **Expected:** Every import entry point offers the same review/privacy decision, and effective privacy is atomic with the import. A failed private placement must fail the import or force the document to local-only.
- **Evidence:** Confirmed in source. `share.ts:19` hardcodes `localOnly: false`; `useLibrary.ts:148` swallows membership failure.
- **Root cause:** Import and privacy placement are two independent commits; share is a faster but less safe path.
- **Impact:** Private content can become eligible for remote inclusion when providers return; users may not know a shared file skipped review. Conservative default is currently protected only by the sealed pilot.
- **Recommended solution:** Route share import through a pending review state (even a compact one), carry local-only/private-collection choice into `importDocument`, and add membership inside that transaction or roll back.
- **Alternatives:** Reject share import while sealed or mark every shared import local-only until reviewed.
- **Complexity:** M. **Dependencies:** KA-01, KA-10.
- **Acceptance:** Shared import shows the same privacy controls; membership failure leaves the document private or the import fails; integration test proves no public derivative of a private collection.
- **Verification:** Share intent with a TXT fixture into a private collection; inspect document and collection flags.

### KA-04 · A late chat load can replace live messages and stream state — High

- **Files:** `src/features/chats/useChatSession.ts:96-143,572-579`; `app/chat/[id].tsx:151-213`.
- **Current:** The initial chat/messages effect depends on the whole `workspaceState` object. Any workspace state change (theme, text size, default model, mode) re-runs the effect. The message fetch unconditionally calls `setMessages(rows.map(fromRow))`, even if the user has already appended, streamed, or edited messages.
- **Expected:** Load messages once per chat identity, then merge or ignore a stale response. In-session state should not be replaced by an older database snapshot.
- **Evidence:** Confirmed in source. The effect’s dependency array includes `workspaceState` (`:143`); the fetch has only an `active` flag, not a generation/epoch guard (`:572-579`).
- **Root cause:** UI state and durable state are updated by independent async paths with no turn/epoch ownership.
- **Impact:** Changing theme/model while a chat is open can reset the visible thread, duplicate optimistic turns, or interrupt a streaming answer; the user may see a different history from what was persisted. This is the same class as the previously observed Regenerate duplication.
- **Recommended solution:** Key the load by chat ID and a session epoch; ignore loads started before the current epoch; merge by stable message IDs; keep a single mutation queue/reconciliation path.
- **Alternatives:** Disable the in-session settings that trigger `workspaceState` changes until reload; simpler but still leaves the race on cold navigation.
- **Complexity:** M. **Dependencies:** KA-14.
- **Acceptance:** Rapid send + theme/model change + force-stop/reopen preserves exactly one ordered thread with no lost or duplicated turns.
- **Verification:** Native instrumentation/fault injection around the message query; assert UI and DB order after each action.

### KA-05 · Stop does not cancel retrieval or model preparation — Medium

- **Files:** `src/features/chats/useChatSession.ts:286-288,326-390,472-474`; `src/chat/orchestrator.ts:27-44`; `src/engines/llm.ts:38-49,64-94`.
- **Current:** `send` marks streaming, performs query embedding, retrieval, and `ensureLoaded`, and only then creates the `AbortController`. Stop during “Thinking…”/loading aborts nothing. `generate` also does not reject an already-aborted signal.
- **Expected:** Cancellation is available from queue entry, covers retrieval/load/generation, and releases acquired resources.
- **Evidence:** Confirmed in source. The Stop control is visible while `streaming` is true, but `abortRef` is null during preparation.
- **Root cause:** Per-hook cancellation is narrower than the actual job.
- **Impact:** Stop appears broken on slow devices or large libraries; work continues and may later mutate UI/DB after the user stopped.
- **Recommended solution:** Create the controller at job admission; pass its signal to gate acquisition, embedding, retrieval, load and generation; check before each stage; await cleanup.
- **Alternatives:** Hide Stop until generation begins and label the earlier phase non-cancellable; honest but poor UX.
- **Complexity:** M. **Dependencies:** KA-06.
- **Acceptance:** Stop works while queued, loading, retrieving and decoding, and no completion lands after cancellation.
- **Verification:** Native test with an artificial slow gate and slow load.

### KA-06 · The AI Resource Manager does not own native handles — High

- **Files:** `src/resources/gate.ts:8-40`; `src/engines/llm.ts:30-49,53-127`; `src/chat/orchestrator.ts:29-40`; `src/rag/indexer.ts:29-50`; `src/features/chats/useChatSession.ts:145-148,253,534-541`; `src/features/benchmark/generation.ts:26-66`; `app/compare.tsx:66-92`; `src/features/voice/transcribe.ts:20-59`; `src/features/models/useModels.ts:74-83`.
- **Current:** The gate is used for query embedding and indexing only. Chat generation, benchmark, comparison, Whisper and OCR bypass it. `llmEngine` keeps process-global generation/embedding handles. `load` releases the old handle before attempting the new one and leaves the module variable pointing at the released context if the new load fails. Chat unmount unloads the global generation handle; removing the active model does not unload it.
- **Expected:** One lease owner for every heavyweight job and native handle, with admission, priority, cancellation, pressure handling and cleanup.
- **Evidence:** Confirmed in source. `load` (`llm.ts:38-49`) assigns only after success; `generation` is not cleared on failure. No gate call exists in benchmark/compare/STT/OCR.
- **Root cause:** Per-screen hooks and module globals substitute for a runtime service.
- **Impact:** Concurrent screens can race on one handle; a failed switch can leave a dead context; memory/power are not released deterministically; removing a model during generation can break the next call.
- **Recommended solution:** Introduce a small runtime service owning one heavyweight lease initially: job records, abort/cleanup, explicit context state, pressure handling, safe load/replace/unload, and search-only fallback. Keep the existing adapters and token batching.
- **Alternatives:** Serialize by UI navigation (one AI screen at a time) as a short-term containment; still needs handle cleanup correctness.
- **Complexity:** L. **Dependencies:** KA-05, KA-07, KA-09.
- **Acceptance:** No two jobs use a handle concurrently; failed loads release the old handle or keep it valid; remove/switch/unload cannot leave a stale context; cancellation frees native resources.
- **Verification:** Repeated load/unload/switch cycles on a physical mid-range device with RSS and crash monitoring.

### KA-07 · Vault/key discovery and wipe are not fail-closed — High

- **Files:** `src/database/open.ts:11-20,24-54,78-113`; `src/database/vaults.ts:24-46,85-119`; `src/features/workspace/state.tsx:131-167`; `app/deletedata.tsx:36-51`; `app/_layout.tsx:100-111`.
- **Current:** `readKey` creates and stores a new random key whenever SecureStore has no entry, before checking whether a database already exists. If the key entry was lost, the existing DB can no longer open and the only offered recovery is a wipe. `readRegistry` conflates a read error with “no registry”; `ensureRegistry` then writes a fresh default and can orphan existing vault databases. `wipeWorkspace` catches registry/file/cache failures; `deleteVault` and `clearVaults` swallow deletion errors. The UI navigates to Welcome after an attempted wipe.
- **Expected:** Distinguish first-run key creation from missing-key recovery; preserve the registry on transient read failure; make wipe observable, retryable and truthful; never present a partial wipe as success.
- **Evidence:** Confirmed in source. Vault creation/switching/deletion are frozen in the pilot, which limits exposure but does not make the code correct.
- **Root cause:** The keyed registry is treated as best-effort metadata rather than the root of the data lifecycle.
- **Impact:** Data loss or apparent loss after SecureStore/registry failure; orphaned encrypted databases; users may believe all data is erased when some remains.
- **Recommended solution:** On existing DB with missing key, fail into a distinct recovery state (not a new key). Treat registry read failure as an error, never as absence. Make wipe a journaled job that reports each artifact category; retry failed categories; only show complete when the verification pass succeeds.
- **Alternatives:** Single-vault build for the first release, with the same fail-closed key semantics. Lower scope, easier verification.
- **Complexity:** L. **Dependencies:** KA-06, KA-08.
- **Acceptance:** Missing key, corrupt registry, disk-full and interrupted wipe produce distinct visible states; no existing DB is silently inaccessible or orphaned.
- **Verification:** Fault-inject SecureStore and file deletion on an authorized build; inspect DB/model/cache artifacts after restart.

### KA-08 · Backup/restore and portable export are incomplete or misleading — High (latent)

- **Files:** `src/features/backup/backup.ts:33-74,76-158`; `src/features/backup/model.ts:41-49`; `src/features/backup/crypto.ts:60-112`; `app/backupexport.tsx:40-174`; `app/privacy-policy.tsx:22`; `src/database/repositories.ts:221-222`; `src/database/schema.ts:397-402,409-414`.
- **Current:** In-place restore is disabled by the pilot. Backup collection reads whole tables and base64-encodes originals in memory. Restore does not validate row fields, does not restore branch source columns, replaces content before proving the archive is complete, and rebuilds search separately. Workspace JSON/Markdown export uses UI-capped queries: 200 documents (`documentStatusQuery`) and 100 chats (`chatListQuery`). The privacy policy promises a “full archive”.
- **Expected:** A coherent, versioned snapshot with deep validation, size limits, branch/provenance preservation, staged restore, and either full export or an explicit, disclosed subset.
- **Evidence:** Confirmed in source. `isBackup` checks only that table containers are arrays. Export limits are visible in the SQL.
- **Root cause:** Backup is a convenience feature layered on capped UI reads, not a first-class data lifecycle.
- **Impact:** Silent truncation; memory pressure on large libraries; when restore is re-enabled, a malformed or partial archive can replace working content with incompletely indexed data.
- **Recommended solution:** Version the archive, validate with limits before reading, snapshot consistently, stage and validate before replacement, preserve branch/provenance fields, and use uncapped snapshot queries for export with honest scope labels.
- **Alternatives:** Keep restore disabled for launch and label export as a capped portable subset. Simpler, but must be explicit.
- **Complexity:** L. **Dependencies:** KA-07, KA-10.
- **Acceptance:** Multi-vault fixture with revisions/branches round-trips exactly or fails without touching current data; oversized/malformed/wrong-passphrase archives are rejected before mutation; export counts match advertised scope beyond 100 chats/200 documents.
- **Verification:** Host + native round-trip and failure injection.

### KA-09 · Model install state trusts filenames, not verified bytes — High

- **Files:** `src/models/downloader.ts:25-28,38-87`; `src/features/models/reconcile.ts:5-25`; `src/features/models/useModels.ts:28-39,74-83`; `src/models/catalog.ts:20-78`.
- **Current:** `isInstalled` means “file exists and size > 0”. `reconcileModels` treats a present file as installed and writes the catalog SHA-256 into the DB without re-verifying the file. `downloadModel` returns early if the final file exists. A network failure can leave a `.part` file until the next attempt. Removing a model deletes its file/DB row without unloading the native context.
- **Expected:** Discover → download → verify digest/size → atomically publish → installed. Corrupt or interrupted artifacts are quarantined, never loadable. Removal coordinates unload.
- **Evidence:** Confirmed in source. The download path does verify digest/size before moving the staged file; the install/readiness path does not.
- **Root cause:** Presence is used as a proxy for verified identity.
- **Impact:** A corrupted or partial model can be shown as installed and handed to `llama.rn`/Whisper, causing load failures or crashes; a removed active model can leave a context reading a deleted file.
- **Recommended solution:** One serialized artifact state machine per model, deep verification on reconcile, quarantine on mismatch, recoverable partial cleanup, and engine unload before removal.
- **Alternatives:** Verify on every launch (slower but simpler) and hide installed state until verified.
- **Complexity:** M. **Dependencies:** KA-06.
- **Acceptance:** Corrupt/short/partial files never appear loadable; process death during download/verify is recoverable; removing/installing an active model is safe.
- **Verification:** Inject checksum mismatch, truncated file, interrupted download, low disk and removal during load on a physical device.

### KA-10 · Import identity, membership and derivative deletion are not one lifecycle — Medium

- **Files:** `src/database/repositories.ts:164-208,321-323`; `src/features/library/useLibrary.ts:127-171`; `src/database/schema.ts:52-63,81-103`.
- **Current:** Same-name imports become revisions of the existing document; same-hash imports under another name are rejected as duplicates (historical hashes included); collection membership is a separate best-effort write; deleting a document leaves persisted evidence excerpts inside messages (JSON `evidence`/`retrieved`) and chat scope rows cascade away.
- **Expected:** Explicit replace-vs-import on name collisions, atomic privacy/membership publish, and a disclosed/available state for citations derived from deleted sources.
- **Evidence:** Confirmed in source. `importDocument:167-179`; `useLibrary:148`; `messages` evidence is JSON.
- **Root cause:** Filename is used as durable identity; derivatives are not tracked as references.
- **Impact:** An unrelated same-name file can replace a document; a deliberate re-import of historical content can be blocked; deleted-source excerpts remain readable in chat and export.
- **Recommended solution:** Confirm replacement explicitly, distinguish content identity from display name, include membership in the import transaction, and offer targeted derivative removal or an “unavailable source” state.
- **Complexity:** M. **Dependencies:** KA-03, KA-08.
- **Acceptance:** Import policy is deterministic and visible; a private collection cannot lose privacy on a failed write; deleting a source explains and controls retained excerpts.
- **Verification:** Host schema tests plus native import/delete flows.

### KA-11 · PDF extracted-text pages and citation excerpts are not truthful — High

- **Files:** `src/features/library/document-parts.ts:1-22`; `src/features/library/useDocument.ts:19-27`; `app/document/[id].tsx:126,190-202`; `src/rag/chunker.ts:29-34,54-78`; `src/rag/search.ts:97-111`; `src/rag/excerpt.ts:5-32`.
- **Current:** The extracted-text viewer splits the body into fixed 1,400-character parts and labels them “PASSAGE n” and “p. n”, where `n` is the part index, not the source page. Imported `[Page N]` markers are rendered inline. Chunk text prepends overlap from the previous chunk while keeping the new chunk’s locator, so an excerpt can begin in the overlap and duplicate text.
- **Expected:** A passage shows its real page/section; internal markers are not reading content; an evidence excerpt is a contiguous body span with exact start/end.
- **Evidence:** **Observed** on the installed APK. Opening `Week_01.pdf` displayed “Passage 1 of 14” and “p. 1”, but the passage contained page 1 and page 2 content (`[Page 1] … [Page 2] …`). Knowledge Search displayed a duplicated sentence: “In modern introductory AI, the rational-agent viewpoint is especially useful: an agent receives information / In modern introductory AI, …”.
- **Root cause:** Character windowing is presented as pagination; chunk overlap is not accounted for when excerpting or locating.
- **Impact:** Users and citations can point to the wrong page; evidence looks corrupted/duplicated; claim verification is harder.
- **Recommended solution:** Store/import page or section metadata separately, render it as navigation rather than body text, generate excerpts from the intersection of the requested chunk span with the body (never the overlap prefix), and persist exact excerpt start/end.
- **Alternatives:** Hide the extracted-text page label until real page mapping exists; show “Passage” only.
- **Complexity:** M. **Dependencies:** KA-12.
- **Acceptance:** A known multipage PDF opens at the cited page, the extracted view does not claim a false page, and excerpts are contiguous and non-duplicated.
- **Verification:** Fixture with repeated text, overlap, blank pages and revision changes; compare visible page/excerpt with the source PDF.

### KA-12 · Retrieval and grounding quality are uncalibrated — High

- **Files:** `src/rag/search.ts:12-13,77`; `src/rag/vector.ts:1-3`; `src/rag/sufficiency.ts:10-21`; `src/rag/citations.ts:9-29`; `src/chat/prompt.ts:11-19`; `app/chat/[id].tsx:396-447`.
- **Current:** Evidence is considered sufficient if any content term appears in an excerpt or a vector similarity reaches 0.45. Citation validation checks labels only. Documents-only abstention runs before prompt fitting. There is no labelled corpus, recall@k, unsupported-answer rate, or entailment check. The UI distinguishes cited from retrieved sources, which is valuable.
- **Expected:** Measured retrieval and answer support on a representative corpus; explicit unsupported-answer accounting; abstention based on evidence support, not presence.
- **Evidence:** Confirmed in source. The threshold values are constants with no calibration artifact; tests cover mechanics, not quality.
- **Root cause:** Quality is asserted qualitatively rather than measured.
- **Impact:** Plausible-looking answers can be unsupported; retrieved-source footers prevent false citation claims but do not prove entailment. Product targets remain targets.
- **Recommended solution:** Build the synthetic/labelled corpus, measure keyword/semantic/hybrid recall@k and locator correctness, then measure answer support. Keep thresholds configurable by corpus. Add an extractive fallback for documents-only mode when generation is weak.
- **Alternatives:** Restrict documents-only chat to extractive answers until a corpus passes; simple and truthful.
- **Complexity:** L. **Dependencies:** KA-11, KA-15.
- **Acceptance:** Report recall@k, locator/excerpt correctness, unsupported-answer rate and denominators separately; no quality claim without measured evidence.
- **Verification:** Versioned corpus + runner; evaluate multiple models.

### KA-13 · Scope editing loses authored intent and can widen retrieval — High

- **Files:** `app/chat/[id].tsx:527-607`; `src/features/chats/useChatSession.ts:564-568`; `src/database/repositories.ts:465-488`.
- **Current:** The scope sheet reconstructs selected collections by testing whether any expanded document ID overlaps; it then saves every expanded document as a direct document selection plus the collection IDs. Authored “this collection” intent becomes a materialized snapshot. Save errors are swallowed, and the UI reports success.
- **Expected:** Load the authored scope, present collection vs direct-document selections faithfully, and save exactly what the user selected.
- **Evidence:** Confirmed in source. `:562-564` derives collections; `:583,604-605` materializes `direct`. `setScope` catches.
- **Impact:** A chat can retrieve more than intended; new collection members are not picked up; scope drifts after restart. A privacy/scope bug, not just UX.
- **Recommended solution:** Load authored scope entries, compute expansion separately for preview, save the explicit entries, surface errors, and test overlapping collections.
- **Alternatives:** Store only expanded document IDs and label the chat that way; simpler but should be explicit.
- **Complexity:** M. **Dependencies:** KA-10.
- **Acceptance:** Reopening a chat preserves exactly the authored selection; two overlapping collections never gain membership through scope editing alone.
- **Verification:** UI/native test with overlapping collections and restart.

### KA-14 · Chat mutations can report success on failure; branch can copy the whole chat — Medium

- **Files:** `src/features/chats/useChatSession.ts:476-555`; `src/database/repositories.ts:414-433,594-616`.
- **Current:** `saveAnswerAsNote` swallows a write failure and returns `true`. Rename, pin, archive and `setScope` swallow failures and update UI/state. `branchFrom` passes `message.dbId ?? null`; with `null`, the repository uses `MAX_SAFE_INTEGER`, copying every message, not the intended branch point.
- **Expected:** Durable results are awaited and surfaced; branching requires a persisted message ID.
- **Evidence:** Confirmed in source. `:549-555`; `:543-547`; `:414-433`.
- **Root cause:** Optimistic UI without reconciliation or typed mutation results.
- **Impact:** Users see a saved note or renamed chat that did not persist; branching from a just-streamed answer can produce a full-chat clone. This is the same family as the previously observed Regenerate defect.
- **Recommended solution:** Return typed results, disable actions until the message is persisted, and branch by stable ID. Show actionable failures.
- **Alternatives:** Flush writes before enabling actions; acceptable short-term.
- **Complexity:** M. **Dependencies:** KA-04.
- **Acceptance:** Every visible success has a durable row after restart; branch contains exactly the messages up to the chosen point.
- **Verification:** Fault injection at each write + force-stop/reopen.

### KA-15 · Accessibility tokens and controls fail the stated bar — High (FR-17)

- **Files:** `src/theme/index.tsx:64,100`; `src/components/atelier.tsx:240-254`; `src/components/shell.tsx:356-368,388`; `app/appearance.tsx:134`; `app/accessibility.tsx`; `app/docsummary.tsx:139`; `app/knowledge-search.tsx:114`; `app/(workspace)/models.tsx:217-219`; `app/chat/[id].tsx:646-648`.
- **Current:** `textMuted` is `#8E8699` on light and `#7D758C` on dark, used for placeholders and metadata. Measured WCAG contrast: 3.24:1 on ivory, 2.99:1 on linen; 4.48:1 on dark background, 3.96:1 on dark container. Several controls are 36–44 dp tall: filter chips (36), reading-size chips (40), depth chips (44), model/provider buttons (44), stop pill (36), chat icon actions (40). The shared `Dialog` always uses `animationType="slide"` and does not consult reduce-motion.
- **Expected:** 4.5:1 normal text, 3:1 large text, 48 dp hit areas, and reduced-motion respected by sheets.
- **Evidence:** Contrast computed from the implemented tokens. Dimensions read from styles. Some controls have `hitSlop`, which can enlarge effective area but does not guarantee 48 dp; node bounds are the safer acceptance measure.
- **Root cause:** Decorative muted role reused for informational text; visual size treated as hit size; motion preference applied only to the Gem/shimmer.
- **Impact:** Low-vision users may not read metadata; motor-impaired users face small targets; vestibular users still get slide animation. This gates FR-17.
- **Recommended solution:** Add semantic control/focus roles, raise muted contrast to at least the developer DESIGN values, enforce 48 dp, and route sheet animation through the motion preference. Reconcile `DESIGN.md` and the design bundle.
- **Alternatives:** Use the developer DESIGN.md muted values (`#70677B` light, `#A098AC` dark) as the accessibility floor.
- **Complexity:** M. **Dependencies:** KA-18.
- **Acceptance:** Measured contrast and effective hit areas pass on both themes at 360–390 dp and largest text; sheet motion respects reduce-motion.
- **Verification:** TalkBack traversal, contrast measurement on actual surfaces, hierarchy bounds, 200% font scale, reduce-motion on.

### KA-16 · The Android artifact is release-like, not store-ready — High

- **Files:** `android/app/build.gradle:97-118`; `android/gradle.properties:32,37,44,46,79-81`; `app.json:13-24,54-63`; `package.json`; repository root.
- **Current:** The generated release variant signs with the debug keystore. R8/minify is enabled. The installed manifest requests only `INTERNET` and `READ_EXTERNAL_STORAGE` (maxSdk 32); `RECORD_AUDIO` and `SYSTEM_ALERT_WINDOW` are removed, which is good. The share intent filter accepts `*/*`. `android/` is gitignored and generated; there is no tracked CI, EAS config, signing setup, license file or SBOM. `npx expo install --check` reports nine version mismatches; `npm audit --omit=dev` reports seven moderate advisories (zero high/critical), mostly transitive.
- **Expected:** A reproducible clean-prebuild, release-signed AAB/APK pipeline with pinned compatible dependencies, a dependency/license disposition, narrow intents, and retained native configuration.
- **Evidence:** Observed installed package/version and permissions; confirmed Gradle signing/minify and dependency-check results. The APK is 133,099,270 bytes; ABI composition was not inspected.
- **Root cause:** Local, incremental release process rather than a release pipeline.
- **Impact:** The artifact cannot be published; debug signing is unacceptable; dependency drift can cause runtime/native mismatches; `*/*` shares the app as a target for unrelated files.
- **Recommended solution:** Add a clean prebuild + signed release CI, managed versioning, internal/release profiles, a reviewed permission/intent set, dependency pins, lockfile verification, license/notice files, and an SBOM.
- **Alternatives:** EAS Build with a managed release profile if the project accepts Expo’s hosted build path.
- **Complexity:** L. **Dependencies:** KA-02, KA-17.
- **Acceptance:** A fresh checkout produces an independently installable arm64 build and signed AAB; permissions/intents are justified; dependency dispositions recorded.
- **Verification:** Clean-room build, `apksigner verify`, manifest inspection, dependency audit review.

### KA-17 · Testing stops at host logic; launch-critical integration is untested — High

- **Files:** `package.json:10-14`; `tests/`; `docs/TESTING_ANDROID.md`.
- **Current:** `npm run typecheck` passes and `npm test` runs 171 Node host tests across schema, import, retrieval, payload, approval, backup crypto, revisions, vector SQL and UI helpers. There is no app E2E, native integration suite, network/security test, visual regression, performance gate or CI.
- **Expected:** Release-gate tests for the actual artifact: chat lifecycle, import/share/privacy, model lifecycle, native SQLCipher/vector, provider policy, delete-all, backup/restore, and accessibility.
- **Evidence:** Commands run in this audit: typecheck passed; 171 tests passed. A limited device pass verified Home/Settings/Privacy/Knowledge Search/Library/PDF; it did not exercise cold onboarding, model download, generation, backup, vault switching, OCR/voice or destructive flows.
- **Root cause:** Host tests cover pure logic well, but no automation owns the native/app boundary.
- **Impact:** Defects such as Regenerate duplication and the late-load clobber survive a green suite; release confidence is not measurable.
- **Recommended solution:** Add a release-APK smoke suite, hermetic native tests for SQLCipher/vectors/policy, a synthetic RAG corpus, dual-theme snapshots and a physical-device matrix. Keep local-only diagnostics; do not add default telemetry.
- **Alternatives:** Start with one scripted release smoke path (import → search → document → restart) and expand.
- **Complexity:** L. **Dependencies:** starts with P0; final gate after KA-01–16.
- **Acceptance:** CI runs types, host tests, lint and a signed candidate build; each P0 has an app-level regression; physical release evidence is recorded.
- **Verification:** Run the suite from a clean checkout and on a physical device.

### KA-18 · Documentation and user-facing claims drift from behavior — Medium

- **Files:** `README.md`; `PRORJECT_OVERVIEW.md`; `docs/Knoveliq_Developer_Docs/docs/ROADMAP.md:3`; `docs/Knoveliq_Developer_Docs/docs/DESIGN.md:26-69`; `docs/knoveliq_ui_ux_design_system/knoveliq_design_system.md:28-73`; `app/privacy-policy.tsx:22`; `app/about.tsx:54`; `app/settings.tsx:33-37`; `src/theme/index.tsx:11-15`.
- **Current:** ROADMAP still says “M1 in development”. README and PRORJECT describe broad guarantees that the audit qualifies. `DESIGN.md` uses muted colors `#70677B`/`#A098AC`; the design bundle and implementation use `#8E8699`/`#7D758C`. The privacy policy promises a “full archive” though export is capped. About says OCR/offline voice are planned although both are implemented; it also groups device sync/iOS as planned, which is correct. Settings/appearance call the sizes “Compact/Standard/Large” in one place and “Regular/Large/Larger” in another.
- **Expected:** One status/verification ledger keyed by feature gate and artifact; release-facing claims map to a testable invariant or an explicit limitation.
- **Evidence:** Confirmed by reading docs and screens; observed Settings shows “System · Compact”.
- **Root cause:** Narrative docs evolve separately from implementation and from the design bundle.
- **Impact:** Trust and maintenance cost; privacy claims can overpromise; readers cannot tell implemented vs verified.
- **Recommended solution:** Reconcile tokens, status and capability labels; publish a verification ledger; mark deferred features consistently.
- **Complexity:** S/M. **Dependencies:** KA-01–05, KA-15–17.
- **Acceptance:** Every release promise maps to a test or limitation; links/status review passes.
- **Verification:** Doc lint/status review by engineering, design and privacy owners.

### KA-19 · Duplicated and placeholder surfaces create friction — Medium

- **Files:** `app/settings.tsx:123,146`; `app/workspaces.tsx:79-97`; `app/devicesync.tsx`; `app/voicesettings.tsx:20`; `app/(workspace)/models.tsx:75-111`; `app/(workspace)/index.tsx:100-105`.
- **Current:** Settings exposes both “App lock” and “Vault PIN” routes to the same lock lifecycle. “Workspaces” is reachable though switching/creation are frozen. “Device sync” and “Voice playback” are planned placeholder routes. The Models “Providers” tab contains model setup, catalog, downloads, resource manager and benchmark links regardless of pilot state. Home still offers a workspace switcher that leads to a read-only screen.
- **Expected:** One lock entry path, and deferred surfaces hidden or explicitly marked.
- **Evidence:** Observed Settings; confirmed routes.
- **Root cause:** Features were added incrementally without a navigation contract.
- **Impact:** Dead ends and duplicated settings make users unsure what is active.
- **Recommended solution:** Consolidate lock settings, gate/hide deferred routes from the release path, and keep placeholders in a clearly labelled “planned” area.
- **Complexity:** S/M. **Dependencies:** KA-18.
- **Acceptance:** No duplicate destructive/auth path; no route promises unavailable behavior without a label.
- **Verification:** Route inventory + reachability matrix.

### KA-20 · The Home mode badge can disagree with effective policy — Medium

- **Files:** `app/(workspace)/index.tsx:73,146-155`; `app/settings.tsx:81,147`; `src/features/workspace/state.tsx:40,53,102-105`; `app/_layout.tsx:69`.
- **Current:** `configureGateway` forces sealed under the pilot, and Settings shows “Sealed · local-only”, but Home derives its pill from persisted `state.mode`. If a legacy workspace has `mode = cloud/home`, Home can display “Open”/“Home network” while requests are still sealed. The mode dialog hides those options but the persisted value remains.
- **Expected:** UI displays the effective mode, not the stored preference, whenever policy overrides it.
- **Evidence:** Confirmed in source. Settings computes `effectiveMode`; Home does not.
- **Root cause:** Stored preference and effective policy are separate values with no shared presenter.
- **Impact:** A privacy label can misstate where answers run. This is exactly the kind of reassurance/behavior mismatch the product forbids.
- **Recommended solution:** Derive one `effectiveMode` for all surfaces and show the pilot override explicitly; normalize or clear legacy remote mode on launch.
- **Alternatives:** Force `mode` to sealed during pilot load and preserve the previous choice separately.
- **Complexity:** S. **Dependencies:** KA-02.
- **Acceptance:** Every mode label equals the gateway’s effective policy.
- **Verification:** Seed a legacy `cloud` preference and compare Home, Settings, Chat and Privacy.

### KA-21 · Knowledge Search can silently lose semantic retrieval on fast input — Medium

- **Files:** `src/features/library/useKnowledgeSearch.ts:28-80`; `src/resources/gate.ts:8-13`.
- **Current:** Each query effect uses the fixed gate owner `knowledge-search` and does not abort an in-flight retrieval. A new query can race the old holder; `acquireGate` rejects “already holds”, the embedding is skipped, and results come back keyword-only. The engine label is honest (`keyword`), but the user’s semantic search silently degrades.
- **Expected:** Cancel obsolete searches and either reuse or queue the embedding job; never fail silently due to self-contention.
- **Evidence:** Confirmed in source.
- **Root cause:** A hook-local lifecycle is mapped onto a global gate with a constant owner.
- **Impact:** Inconsistent results while typing; the user cannot tell whether semantic retrieval ran.
- **Recommended solution:** Use a per-request owner, abort the previous controller, debounce before gate acquisition, and surface a “semantic unavailable” state when appropriate.
- **Alternatives:** Skip embedding for queries within a short debounce window.
- **Complexity:** S/M. **Dependencies:** KA-06.
- **Acceptance:** Rapid typing produces one current result, no self-deadlock, and an accurate engine label.
- **Verification:** Instrument gate acquisitions and query completions.

### KA-22 · Library document actions are long-press-only and the overview is partial — Medium

- **Files:** `app/(workspace)/library.tsx:108-125,139-161`.
- **Current:** The document menu (details, revisions, privacy, reindex, delete) is opened only by a 400 ms long-press on a row. There is no visible affordance; the row’s accessibility label is only the document name. The “Recently added” section renders `documents.slice(0, 4)`.
- **Expected:** A visible, labelled action affordance and a clear path to all documents.
- **Evidence:** Confirmed in source; the “All documents” link exists, which mitigates the partial list.
- **Root cause:** Interaction was optimized for a visual mock rather than discoverability.
- **Impact:** Users may never find privacy/reindex/delete; screen-reader users cannot discover the menu.
- **Recommended solution:** Add a row menu button with an accessibility label/hint, or use a visible overflow icon; keep long-press as a shortcut.
- **Complexity:** S. **Dependencies:** KA-15.
- **Acceptance:** Every document action is reachable via a visible, labelled control in both themes and with TalkBack.
- **Verification:** Touch + screen-reader walkthrough.

### KA-23 · The PIN is a convenience lock with fast hashing and volatile throttling — Medium

- **Files:** `src/features/lock/lock.ts:7-33`; `src/features/lock/throttle.ts:1-15`; `src/components/lock-gate.tsx:44-69,124-159`; `app/applock.tsx:71-73`.
- **Current:** The PIN is stored as `SHA-256(salt:pin)` in SecureStore. Throttling is React state (`failures`, `blockedUntil`) and resets on restart. The lock fails closed if state cannot be read, which is positive. Disabling biometric unlock does not require the PIN. The UI correctly calls it a convenience lock and does not claim key encryption.
- **Expected:** A slow KDF, durable throttling, and reauthentication for sensitive lock changes.
- **Evidence:** Confirmed in source.
- **Root cause:** A UI barrier is implemented like a session convenience, not an authentication boundary.
- **Impact:** An attacker with an unlocked device and extraction capability can brute-force a 4-digit PIN; relaunch resets the attempt counter. This is a secondary risk, not a substitute for the SQLCipher key.
- **Recommended solution:** Use a memory-hard KDF (or platform Keystore gate), persist throttle state with integrity, and require the current PIN to disable biometrics. Keep the truthful “convenience lock” copy.
- **Alternatives:** Require 6–8 digits by default and document the 4-digit risk.
- **Complexity:** M. **Dependencies:** KA-07.
- **Acceptance:** Restart cannot reset the delay; PIN verification is expensive; sensitive changes reauthenticate.
- **Verification:** Physical-device lock tests including interrupted SecureStore writes.

### KA-24 · Several user-facing labels misdescribe the data they show — Medium

- **Files:** `app/settings.tsx:103-115`; `app/storage.tsx:44-52,87`; `app/privacy.tsx:82-83,106-108`; `src/database/open.ts:40`; `src/privacy/gateway.ts:57`.
- **Current:** Settings labels device-wide used/total disk as “Workspace total”; Storage correctly says device usage includes other apps. Privacy says the audit log stores only “destination host, provider label, model, truncated digest, outcome and time” and describes it as provider attempts, but the implementation stores the full destination URL and also records successful/failed model downloads. The “Sent” outcome for a download can look like user content was sent. “Device encryption · AES-256 · Hardware keystore” conflates the SQLCipher database cipher with SecureStore key custody.
- **Expected:** Labels match what is stored/displayed, with downloads distinguished from provider content transfer.
- **Evidence:** **Observed** on the installed APK. Privacy showed `huggingface.co`, the full model URL, `[Model download]`, a digest and “Sent”/“Failed” entries; Settings showed “Workspace total 2.6 / 10 GB”.
- **Root cause:** Copy written for one intended source (provider requests) was reused after downloads and host storage were added.
- **Impact:** Users cannot accurately audit what left the device or how much space the app owns; a privacy promise looks inaccurate.
- **Recommended solution:** Separate “provider requests” from “model downloads” in the log, use “destination”/URL wording, show the full artifact category, label device storage vs workspace storage, and describe encryption/key custody precisely.
- **Complexity:** S. **Dependencies:** KA-02, KA-18.
- **Acceptance:** Copy matches stored fields and actual categories; no absolute claim without evidence.
- **Verification:** Screenshot/string review against the database schema and outbound recorder.

### KA-25 · Engine utility cleanup can throw on unavailable native modules — Low

- **Files:** `src/engines/llm.ts:123-127`.
- **Current:** `releaseAllEngines` evaluates `llama()` synchronously inside `Promise.resolve(llama().releaseAllLlama())`. If the native module is unavailable, `llama()` throws before the promise chain, so the `.catch` does not protect the cleanup path.
- **Expected:** Cleanup is best-effort even when the native module is absent (for example, a JS-only host or a failed native load).
- **Evidence:** Confirmed in source.
- **Root cause:** Native resolution is treated as infallible inside a best-effort cleanup helper.
- **Impact:** Low; affects reset/delete flows on an incomplete build. Wrap the call in a guarded helper.
- **Recommended solution:** Move `llama()` inside a try/catch or make `releaseAllEngines` check availability first.
- **Complexity:** S. **Dependencies:** none.
- **Acceptance:** Reset works when native AI modules are unavailable.
- **Verification:** Host/unit test with a missing module.

---

## Feature completeness matrix

Status applies to the specific workflow in the row, on this baseline. “Complete and verified” does not extend to untested devices or adjacent behavior.

| Feature / requirement | Status | Evidence and boundary |
|---|---|---|
| FR-01 account-free onboarding, skip model | Implemented but unverified | Welcome/onboarding routes and skip path exist; no fresh-profile run in this audit. |
| FR-02 persistent chats create/rename/reopen/delete | Partially implemented | Schema/UI present; late-load clobber, swallowed mutations and branch-point defects (KA-04, KA-14). |
| FR-03 general chat, local answer | Implemented but unverified | Prior emulator evidence; not re-run here. |
| FR-03 document/mixed chat and scope | Partially implemented | Retrieval works (Knowledge Search observed); scope re-edit widens; answer quality unmeasured (KA-13). |
| FR-04 streaming, Stop, edit, regenerate | Partially implemented | Streaming UI present; Stop cannot cancel retrieval/load; Regenerate fix is historical and not re-tested (KA-05, KA-14). |
| FR-05 local/remote model switching + actual metadata | Partially implemented | Local metadata stored; remote disabled; engine lifecycle unsafe (KA-06). |
| FR-06 picker import TXT/PDF/Markdown | Complete and verified (core path) | Library shows three documents; PDF viewer opens; import transaction present. Share path differs (KA-03). |
| FR-06 share-sheet import | Partially implemented | Works but bypasses review/privacy (KA-03). |
| FR-06 OCR and camera review | Implemented but unverified | ML Kit code and cleanup present; permission-denial flow historically verified; not re-run. |
| FR-07 collections, dedupe, revisions | Partially implemented | CRUD and revisions exist; membership best-effort; name identity implicit (KA-03, KA-10). |
| FR-08 index status/cancel/retry/reindex | Partially implemented | UI and cooperative checks; no durable job/checkpoint; engine/gate gaps (KA-06, KA-21). |
| FR-09 offline keyword + hybrid search | Complete and verified (keyword/hybrid) | **Observed:** “Keyword + semantic” returned fixture matches. Independent semantic search documented. Ranking unmeasured. |
| FR-09 keyword-only with no models | Implemented but unverified | Host tests and historical claim; not re-run by removing the model. |
| FR-10 citations, staleness, abstention | Partially implemented | Revision/offset/stale UI present; overlap duplication and no entailment (KA-11, KA-12). |
| FR-11 source preview + PDF page | Partially implemented | Citation sheet and historical text work; extracted-text page labels are false (KA-11). |
| FR-12 model catalog/download/verify | Implemented but unverified | Catalog + digest download code; not re-run; reconcile/trust defect (KA-09). |
| FR-13 external provider | Disabled (pilot) | UI explicitly disabled; consent/destination defects remain for re-enable (KA-02). |
| FR-14 central privacy enforcement | Partial containment | Gateway + local-only filter + audit; provenance and share gaps (KA-01–03). |
| FR-15 temporary chats | Implemented but unverified | Source and historical evidence; not re-run. |
| FR-16 SQLCipher workspace + keys | Implemented but unverified | Observed app persistence; raw encryption/wrong-key not inspected; key lifecycle risk (KA-07). |
| FR-16 encrypted backup/export/delete-all | Partially implemented | Export exists; restore disabled; export truncates; wipe status not guaranteed (KA-07, KA-08). |
| FR-17 themes, text size, accessibility | Partially implemented | Both themes render; contrast/touch/motion gaps (KA-15, KA-18). |
| FR-17 storage overview | Partially implemented | Screen works; device/workspace labeling wrong (KA-24). |
| FR-18 resource-aware inference/recovery | Partially implemented | Gate covers only indexing/query embedding; no central lifecycle (KA-05, KA-06). |
| Voice WAV transcription | Implemented but unverified | whisper.rn code, cleanup and notification present; not re-run. |
| Live microphone / TTS | Missing | File-based only; playback route marked planned. |
| Study notes/prompts/flashcards/quiz | Implemented but unverified | Routes and repositories present; not re-run. |
| Personas/memory | Partially implemented | CRUD and restriction flags; provenance leak (KA-01). |
| Pin/archive/search/branch/summary/knowledge map | Partially implemented | Real code; branch/persistence and citation quality gaps (KA-04, KA-14, KA-11). |
| Model comparison / device benchmark | Implemented but unverified | Real runtime calls; not re-run; resource ownership gaps (KA-06). |
| Vaults/PIN/biometrics | Partial containment | Vault creation/switch/delete frozen; PIN works but is convenience-only (KA-07, KA-23). |
| Notifications/tour/help/legal | Implemented but unverified | Local scheduling and routes exist; permission/preview/content not re-run. |
| Encrypted device sync | Placeholder | Design-only route. |
| Public iOS release | Missing | No iOS native project/build. |

---

## Verification performed

### Host checks

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **Passed** (strict; no output). |
| Host tests | `npm test` | **171 passed**, 0 failed/skipped/cancelled, ~0.85 s. |
| Expo compatibility | `npx expo install --check` | **9 mismatches**: `expo`, `expo-dev-client`, `expo-file-system`, `expo-router`, `expo-secure-store`, `expo-sqlite`, `expo-status-bar`, `react-native`, `react-native-screens`. No changes applied. |
| Dependency advisory | `npm audit --omit=dev --json` | **7 moderate, 0 high, 0 critical**. Transitive: `@expo/fingerprint`, `minimatch`, `css-select`, `css-what`; direct via `expo`, `expo-share-intent`, `react-native-svg`. Not an SBOM or native-advisory result. |
| Token contrast | Computed WCAG contrast from theme values | Light muted **3.24:1** on background / **2.99:1** on linen; dark muted **4.48:1** / **3.96:1**. Light developer muted (`#70677B`) is **4.98:1**. |

### Device evidence (Android emulator, release APK)

| Check | Result |
|---|---|
| Package/version | `app.knoveliq.mobile`, versionName `0.1.0`, versionCode `1`, first install 2026-12-11, last update 2026-12-14. |
| Activity launch | `Status: ok`, `TotalTime: 529 ms` (single sample, not a percentile). |
| Home | Rendered; privacy pill **“Sealed · local-only”**; four quick actions; recent chats; `Personal Study` workspace. |
| Settings | Rendered; pilot notice present; “Workspace total 2.6 / 10 GB”; theme “System · Compact”; App lock “Off”. |
| Privacy Center | Rendered; default mode “Sealed · local-only”; “AES-256 · Hardware keystore”; “Online activity log · 4 requests”. Scrolled log showed model downloads with full `huggingface.co` URLs and “Sent”/“Failed” outcomes, not provider requests. |
| Knowledge Search | Rendered; badge “Keyword + semantic”; fixture results across three documents; **observed duplicated overlapping sentence in a PDF excerpt**. |
| Library | Rendered; 3 documents, 0 collections; all three labelled “Keyword + semantic”. |
| Document viewer | Opened `Week_01.pdf`; header “Passage 1 of 14”; node label “p. 1”; first passage contained `[Page 1]` and `[Page 2]` text. |
| Crash buffer | No `app.knoveliq.mobile` fatal entry during the pass. A `com.android.systemui` crash exists and is unrelated. |
| Requested permissions | `INTERNET`, `READ_EXTERNAL_STORAGE` (maxSdk 32). `RECORD_AUDIO` and `SYSTEM_ALERT_WINDOW` are removed. |
| Memory | Idle total PSS ~188 MB (sample; no model loaded during this check). |

### Not verified in this audit

Fresh-profile onboarding; physical Android hardware; provider/Home requests (disabled); vault creation/switching/deletion (frozen); in-place restore (disabled); cold model download and switching; local generation/Stop/Regenerate; OCR/camera; Whisper; backup round-trip; delete-all; biometrics; notifications; network capture; SQLCipher raw-file/wrong-key inspection; large-library/chat stress; low-memory/thermal behavior; iOS.

---

## Documentation versus implementation

| Claim or intent | Current result | Decision |
|---|---|---|
| M1 is in development (ROADMAP) vs app status | The app is beyond M1 in many screens but lacks release validation. | Replace “in development” with an implementation/emulator/physical matrix. |
| Sealed mode has no app-initiated traffic; one gateway | Providers are blocked by the pilot; model downloads intentionally use the network and are recorded. | State the download exception everywhere; do not call downloads part of provider consent. |
| Exact payload consent | Preview/digest/single-use pieces exist, but key/config and mode are not bound; providers are disabled. | Keep disabled until a typed request snapshot is implemented. |
| Local-only material is always excluded | Evidence filter and restricted flags exist; restricted memory/persona can still influence unrestricted local answers; shared imports skip privacy. | Fix provenance and share review before re-enabling remote. |
| Encrypted originals; plaintext cleaned | SQLCipher and app-private PDF cache cleanup exist; process-death cleanup is startup-swept; wipe can be partial. | Disclose private-cache lifetime and make wipe verification truthful. |
| AI Resource Manager owns heavy tasks | The gate covers indexing and query embedding only; generation/benchmark/STT/OCR are outside it. | Either implement ownership or narrow the claim. |
| Citations resolve to the exact revision/page/excerpt | Revision-aware text and PDF page mapping exist; overlap duplication and false “p.” labels remain. | Store exact spans and real page metadata; fix excerpt generation. |
| Full export in open formats | JSON/Markdown export is capped at 100 chats/200 documents and omits some metadata. | Label as a portable subset or add uncapped snapshot export. |
| OCR, offline voice, sync, iOS | OCR and file-based WAV voice are implemented; live capture, TTS, sync and iOS are not. About text mixes these. | Split implemented, implemented-but-unverified, and planned. |
| Design tokens are the approved values | Implementation follows the design bundle, but `DESIGN.md` uses different muted values and contrast fails. | Reconcile to the accessibility floor. |

---

## Prioritized improvement roadmap

| Priority / order | Work | Exit criteria and dependencies |
|---|---|---|
| **P0.1 — Keep containment** | Keep `LOCAL_ONLY_PILOT` sealed and providers/Home/vault switching/restore disabled until the P0 findings close. Align every mode label with effective policy. KA-02, KA-20, KA-24. | No path can send provider traffic or expose a false privacy label. |
| **P0.2 — Make provenance and lifecycle true** | Fix restricted memory/persona lineage; typed remote request snapshot (mode/endpoint/provider revision/key); fail-closed key/registry/wipe; model verify/reconcile; central AI lease and cancellation. KA-01, KA-02, KA-06, KA-07, KA-09. | App-level regression tests prove no restricted derivative leaves, no stale job crosses a boundary, and no unverified model is loadable. |
| **P0.3 — Repair chat and citation truth** | Epoch-guarded chat load; durable mutation results; exact branch points; contiguous excerpts; real page/section labels; scope preservation. KA-04, KA-11, KA-13, KA-14. | Force-stop/reopen and fixture tests show one ordered thread and correct page/excerpt. |
| **P0.4 — Release artifact and minimum gates** | Clean signed build/CI, pinned dependencies, license/SBOM, narrow intents, app smoke suite, physical-device matrix. KA-16, KA-17. | Independently installable candidate + signed AAB; P0 regressions pass on the artifact. |
| **P1 — Privacy/data completeness** | Share-review/privacy atomicity; membership in import transaction; staged backup/restore or explicit subset; derivative deletion policy; measured retrieval/entailment corpus. KA-03, KA-08, KA-10, KA-12. | Controlled tests for private share, restore failure and cited corpus; no silent truncation. |
| **P2 — UX, accessibility, performance** | Contrast/touch/motion fixes; visible document actions; remove duplicate/placeholder paths; physical latency/RSS/thermal baselines; paginated/scalable search. KA-15, KA-18, KA-19, KA-21, KA-22. | WCAG AA on actual surfaces, 48 dp targets, reduce-motion, recorded device metrics. |
| **P3 — Optional scope** | Live microphone/TTS, encrypted sync, iOS, `vec0`/ANN only if measured, richer ranking, more models. | No new outbound/native path before policy and lifecycle contracts are in place; device/licence evidence recorded. |

Do not treat priority as permission to ship an unresolved launch requirement. Start tests alongside each fix, not after.

---

## Audit coverage and reproducibility

### Repository coverage

| Area | Inspected |
|---|---|
| Governance/product/design | Root `AGENTS.md`, `README.md`, `PRORJECT_OVERVIEW.md`, `docs/TESTING_ANDROID.md`, `docs/RAG_SYSTEM.md`, `docs/DEVICE_SYNC_DESIGN.md`, `docs/Knoveliq_Developer_Docs/` (README, PRODUCT, ARCHITECTURE, DESIGN, ROADMAP, BEST_PRACTICES), design-system README/token files, 91 screen families and 182 PNG / 183 HTML inventory. |
| Application source | All `src/**` files listed in the tree and all `app/**` routes at least by source; deep review of chat, document, library, models, settings, privacy, backup, lock, vault, OCR, voice and workspace state. |
| Database/native | Schema/migrations, open/close/wipe, vault registry/keys, repositories, write queue, vectors, FTS queries, engines, resource gate, model downloader/reconcile, privacy gateway/approval/payload/audit. |
| Configuration/release | `package.json`, lockfile presence, `tsconfig.json`, `app.json`, `metro.config.js`, config plugin, generated Gradle config, manifest, ProGuard rules, installed package/permissions. |
| Tests | All 171 host tests and test inventory; no tracked E2E/visual/CI runner found. |
| Design comparison | Token values, typography, spacing, radii, motion, screen inventory; visual state checks on Home, Settings, Privacy, Knowledge Search, Library and Document viewer. |

### Exclusions and limits

- No application source was modified. Pre-existing modified/untracked design and brand assets were preserved.
- `node_modules`, generated build internals and binary assets were not audited line by line; installed dependency source was consulted only where needed.
- The 182 design PNGs were inventoried but not pixel-compared one by one; the audit relies on the design tokens, screen inventory and the sampled native screens.
- No physical Android device, network capture, raw database inspection, iOS build or large-corpus benchmark was available.
- The emulator carries previous audit data; the pass was not a fresh-install onboarding test.
- `adb` device checks were performed sequentially where precision mattered; one parallel command pair raced and was discarded.

### Remaining uncertainties

- Actual SQLCipher encryption parameters, wrong-key behavior and raw-file contents.
- Real provider/Home behavior and exact destination enforcement (disabled).
- Multi-vault isolation under concurrent jobs (frozen).
- Physical-device latency, TTFT, tokens/s, RSS, thermal and battery.
- Retrieval quality/entailment and OCR/STT accuracy on representative corpora.
- Store-signing, ABI splits, app size and Play policy compliance.

---

## Final engineering verdict

1. **Is the existing architecture fundamentally sound?**
   Yes as a stack and module shape. No as an implemented isolation/privacy model: provenance, vault session, resource ownership and destructive lifecycle guarantees are not yet enforceable end to end.

2. **What are the biggest technical risks?**
   Restricted memory/persona entering unrestricted answers; unbound remote consent/destination; chat state being overwritten; unsafe engine handle replacement; missing-key/registry/wipe data loss; corrupt model being treated as installed; false PDF page/excerpt claims.

3. **Which components should be refactored?**
   Vault/session ownership, privacy lineage and typed request authorization, chat turn/attempt persistence, atomic import/scope publishing, AI runtime lease/cancellation, model artifact state, and export/restore staging.

4. **Which components should be preserved?**
   Expo Router and Android-first delivery, SQLCipher/FTS/migrations, the serialized write queue, native `sqlite-vec` cosine with JS fallback, local inference/speech adapters, the no-model keyword path, single-use consent primitives, bundled typography, and the Private Atelier design language.

5. **Is anything unnecessarily complicated?**
   Multiple lock entry paths and multiple import/export entry points without a shared contract. A new framework, hosted vector service, broad state library or sync service would add moving parts before the core lifecycle is correct.

6. **What prevents production readiness?**
   P0 privacy/data-lifecycle defects, false citation/page labels, no store-signed reproducible artifact/CI, no physical-device evidence, no app-level regression gates, and documentation that overstates capability.

7. **What should be fixed before new features?**
   Keep the pilot sealed; fix provenance and remote authorization; make chat load/mutations durable; fix key/registry/wipe and model verification; implement the AI lease; correct excerpt/page truth; then build the release pipeline and physical test matrix.

8. **What would you do differently?**
   Start with an immutable vault session and a typed, default-deny destination object; build one vertical slice with testable storage/citation/privacy semantics; make every success state durable and every failure state truthful; then add screens only when their boundary tests pass. Ship search-only as a legitimate device tier.

9. **Can Knoveliq become a reliable, premium, privacy-first AI application on this foundation?**
   Yes. The artifact runs, the design is distinctive, and the storage/retrieval/AI seams are appropriate. Reliability will come from making the promises true at service boundaries and proving them on the released artifact and physical hardware, not from adding more features or replacing the stack.
