# Product specification

## Vision and audience

A private pocket-sized AI workspace for asking questions, searching personal knowledge, and communicating with AI by text or voice. Internet is optional after initial asset setup. The intended audience is broad (students, researchers, individuals, professionals, business owners and AI enthusiasts); initial validation should focus on document-heavy users, privacy-conscious individuals and users with limited connectivity. Offline RAG is an existing product category, not a unique feature. Differentiate through citation quality, privacy clarity, resource efficiency and polished usability.

### Non-negotiable principles

- Local-first library, index, sessions and processing. No mandatory signup or backend; no default tracking or analytics.
- User choice of models and explicit authorization of outbound data. Never silently fall back to cloud AI.
- Core local features work in airplane mode after required models and assets are installed. Initial download may need internet; local import is a possible future alternative.
- Users can use general AI without documents. Import and keyword search work with neither a generation model nor an embedding model installed. A weak device must not make the entire library unusable.
- Verifiable evidence, honest limitations, portable data and clear deletion behavior.
- Android public release first; iOS compatible architecture, English first, free app initially. Provider API costs may apply.

## Product modes

| Seal | Model destination | User expectation |
|---|---|---|
| Sealed · Offline | On-device | No app-initiated network traffic during sealed operation; local generation and retrieval |
| Open · Cloud AI | Explicitly selected remote provider | Approved question, history and permitted source excerpts may leave device |
| Home network · Private server | User-selected computer/server | Approved data leaves phone; a local network is not equivalent to on-device privacy |

Generation destination is independent of grounding. In all launch modes, retrieval and embeddings stay local. General chat has no source scope; documents-only chat must abstain on missing evidence; mixed mode distinguishes general knowledge from document-backed claims. Local retrieval with remote generation is hybrid RAG, not a fourth privacy seal. Smart routing is later and must remain policy-gated.

## Core entities and user flows

Library contains unique documents, optionally belonging to multiple collections. Chat scope may be none, selected files, selected collections or all permitted items. Chat stores chosen model, execution and grounding settings, messages and citations. Models, providers and user data have separate lifecycles.

- First run: welcome → compatibility check → choose/download model or skip to search-only workspace → optionally import a document → start chat. Online setup is optional; no account required.
- General chat: new session → select model and mode → stream answer → stop/edit/regenerate → reopen later.
- Document chat: import/share file → index progress → select source scope → ask → tap citation → open source at the correct locator.
- Online: switch model → inspect destination and exact proposed payload → approve or keep local → response records actual model/destination.
- Library search: query → keyword/semantic results and snippets → open source or explicitly ask AI.
- Deletion: distinguish unlink from collection, remove source globally, delete chat, uninstall model and delete all app data. Explain derived history and remote provider retention separately.

## Launch requirements

MUST items gate release; conditional features ship only if validated. IDs are backlog/test anchors.

| ID | Requirement |
|---|---|
| FR-01 | Account-free local workspace and skippable onboarding; actionable no-model state. |
| FR-02 | Multiple persistent independent sessions; create, rename, reopen, delete; consistent ordering and scope after restart. |
| FR-03 | General chat and RAG chat with one or more files/collections; documents-only vs mixed grounding. |
| FR-04 | Stream, stop, edit and regenerate; partial/failed messages clearly marked; no silent overwrite of unrelated history. |
| FR-05 | Switch local or remote models within a session; record actual model/version/destination per answer. |
| FR-06 | File picker/share import for supported files; validate type/size; explain unsupported, corrupt or locked files. |
| FR-07 | Collection CRUD and multi-membership; exact duplicate detection; unlink differs from global removal. |
| FR-08 | Persistent indexing status, progress, cancel, retry, reindex and deletion; ready only for consistent index. |
| FR-09 | Independent local search; hybrid keyword and vector retrieval with strict scope filters; clearly labeled keyword-only indexing and search when neither model type is installed. |
| FR-10 | Real, resolvable citations with source revision, page or locator and exact excerpt; unsupported claims flagged; missing evidence abstention. |
| FR-11 | Source preview and original document viewer at cited location. |
| FR-12 | Model catalog, compatibility, license, size, verified download, cancel/remove and safe model lifecycle. |
| FR-13 | At least one user-configured external AI adapter; masked secure keys, explicit destination, connectivity/error states. |
| FR-14 | Central privacy enforcement; local-only files/collections; filter restricted derived history and approve exact external payload. |
| FR-15 | Temporary chats excluded from durable history/memory; disclose remote provider retention. |
| FR-16 | Encrypted sensitive data and original files; secure keys; no default telemetry or unauthorized backup; basic portable export and delete-all. |
| FR-17 | Both selected themes, scalable text, accessible controls, storage overview, understandable recovery states. |
| FR-18 | Resource-aware inference/indexing, cancellation and recovery after process death; no silent network fallback. |

### Conditional and later scope

| Area | MVP baseline / conditional | V2 and beyond |
|---|---|---|
| Formats | Text PDF, TXT, Markdown baseline; basic DOCX/CSV only after parser tests; OCR/scanned PDF candidate if quality and resources permit | XLSX, PPTX, EPUB, saved HTML, richer tables/layout, audio and more formats |
| Voice | Validate offline STT/TTS early; ship push-to-talk and read-aloud if quality acceptable | Rich transcription, live/hands-free conversation, multilingual and multimodal |
| Remote | One compatible cloud adapter; Home network if secure endpoint validation passes | More providers, cost estimates, capability discovery, approved smart routing |
| Organization | Basic chats and collections; temporary chat, basic export | Pin/archive/search/tags, rich notes, bookmarks, branching, compare models |
| Productivity | General prompting; basic saved prompts only if feasible | Summaries, flashcards, quizzes, personas, saved answers, knowledge graph |
| Privacy | Local-only policy, consent, encryption, data deletion/export | App lock, encrypted backup/restore, richer audit UI, inspectable memory, encrypted sync |
| Platforms | Android first, iOS smoke tests | Public iOS, desktop companion if justified |

All common file types and voice remain product goals, not unconditional first-release promises. Do not market unimplemented formats or features. Collaboration, mandatory accounts, enterprise administration, paid plans, autonomous agents and full document editing are out of launch scope.

## Quality and product acceptance

Core local workflow works after setup with network blocked. No unauthorized external transfer. No critical crashes, data-loss or citation integrity defects. Review onboarding completion, successful first document chat, source verification, retrieval accuracy and repeated use via opt-in research or local test metrics, not default telemetry. Numeric targets and device coverage are in ROADMAP. No claim of enterprise compliance, guaranteed offline model quality or certified security without supporting evidence.

## Outstanding decisions

Starter generation and embedding models; supported device tiers; exact launch formats, OCR and voice scope; exact dependency versions; provider scope; name/domain/trademark clearance. Resolve using the roadmap gates. The Private Atelier visual direction is selected; DESIGN owns the design requirements.
