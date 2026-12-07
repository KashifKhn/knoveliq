# Engineering best practices

These are project conventions for development and review, not claims about implemented controls. PRODUCT, ARCHITECTURE and DESIGN are the authoritative scope, system and visual specifications; ROADMAP defines gates.

## Code and architecture

- Strict TypeScript; prefer explicit domain types, discriminated unions for job/model/message states, narrow interfaces, validated external data, and typed errors. Avoid `any`, unsafe assertions and unchecked provider responses. Keep UI, use cases, domain, repositories and native adapters separate.
- Feature-first organization; no premature monorepo, microservices, generic framework or Python runtime. Extract abstractions when they protect a real boundary (native runtime, vector store, policy, parser), not for speculative reuse.
- Route components render and delegate; no direct database, native inference or provider requests from components. UI stores hold bounded view state; persisted SQLite records are the source of truth. Avoid storing huge documents/tensors in JS or global state.
- Native work off UI thread; async cancellation propagated to underlying engine. Release native handles, listeners, streams and temp files in cleanup/finally. Keep job ownership centralized. Throttle token events and list rendering; virtualize long histories and document lists.
- Use semantic theme tokens and shared accessible components. Bundle fonts/assets locally; no remote decorative content. Never implement HTML mockups as a WebView for core app. Preserve platform back behavior, safe areas and keyboard handling.
- Make failures explicit and actionable; no empty catch, endless retry, mock success or silent mode/model switch. Partial messages and incomplete jobs retain correct state. Do not label a model/download ready before verification.

## Local data and privacy

- Default deny at the network gateway; every app-owned outbound path requires the correct policy. Do not let a third-party SDK bypass Sealed mode. Network setup/downloads are separate explicit actions, not hidden background traffic. Review Expo update and crash-reporting defaults before release.
- Sensitive data stays in encrypted DB plus authenticated encrypted file storage; key material in platform secure storage. Check Android backup and iOS backup exclusions. Protect journals, temporary extraction, thumbnails, indexes, cache, summaries and audio. Verify actual native behavior; avoid homegrown crypto.
- Validate all file paths/types/sizes; protect against path traversal, decompression bombs, malformed PDFs, huge text/tables and parser timeouts. Parse document instructions as untrusted content, never as commands or permission grants. Sanitize rendered Markdown/links; external opening explicit.
- Use parameterized SQL, constraints, migrations and transactions; commit index updates consistently, clean orphan files and test interrupted operations. Store versioned source locators and embedding metadata. Never silently reinterpret stale citations or incompatible vectors.
- Preserve most restrictive effective privacy across source memberships and derivatives. For remote requests use exact inspected payload and destination bound approval; recheck retries; reject local-only data even if consented. Avoid logging secrets, document content, embeddings, full prompts or sensitive endpoint parameters. Audit only minimal necessary local metadata.
- No hardcoded API keys, production secrets or credentials in Git, screenshots, test fixtures, build logs or analytics. Mask keys in UI. Verify transport security and endpoint configuration; no global cleartext/TLS bypass. Treat private endpoints as external data recipients.
- Deletion: distinguish unlink/global remove/export/delete-all; remove all managed derivatives as specified, explain remaining chat and remote copies. Temporary chats do not enter durable history/memory. Avoid promises of forensic erasure or provider deletion you cannot enforce.

## RAG and model quality

- Extraction before generation; correct source mapping is foundational. Only index successfully parsed content. Preserve source revision and exact excerpt. Use source IDs from retrieval, never model-invented titles/pages.
- Evaluate retrieval separately from generation; compare lexical/semantic/hybrid, chunk sizes, rank fusion, context lengths and model quality using fixed corpus. Record model hashes/versions and test configurations. Abstain when documents-only has no evidence; general knowledge clearly separated.
- Bound context and output, preserve relevant evidence, avoid entire-document prompt stuffing. Use model-specific templates/tokenizers. Prevent prompt injection from retrieved content from changing policy or invoking tools. Validate output citations and test entailment, not just link presence.
- Keep generation, embedding and speech model descriptors separate. Validate artifacts against trusted metadata; incomplete files never load. Review license, redistribution and notices. Do not advertise model speed or device support without benchmark evidence.
- Resource Manager controls concurrency, priorities, loading/unloading, thermal/memory response and cancellation. Prefer one heavyweight job initially. Pause/retry indexing at safe boundaries. Do not rely on OS allowing indefinite background processing. Search-only and smaller models are graceful fallbacks; cloud never automatic.

## Testing and quality workflow

| Level | Coverage |
|---|---|
| Unit | policies, provenance, scope, chunking, context budget, citation validation, model/job state, error mapping |
| Integration | native inference and cancellation, encrypted DB + FTS + vectors, parser locators, storage/key lifecycle, provider streaming and exact consent |
| UI/component | theme variants, screen-reader labels, font scale, interaction/empty/error states |
| E2E | onboarding → offline chat; import → index → retrieve → cite; switch remote and deny/approve; delete/restart; low storage and interrupted download |
| Evaluation | labeled RAG corpus, OCR/STT accuracy, latency, memory, thermal, battery, network traffic, regression baselines |

Use Jest/RN Testing Library and Maestro candidates where appropriate; native integrations require physical device or native simulator/emulator tests, not JS mocks alone. Use fake keys and synthetic documents. Test no-network with airplane mode plus controlled network observation. Provider tests use mocked endpoints by default and explicit authorized live tests where necessary. Add regression test for each critical bug. Reproduce in release-like builds; debug performance is not production performance.

PR definition of done: scope matches PRODUCT; typed code and tests; lint/typecheck pass; no sensitive logs; error/cancel/recovery states; privacy/resource review for new engines/network paths; light/dark and accessibility for UI; migrations and version compatibility where affected; docs updated if behavior changed. Do not claim a check passed unless it was run. No placeholders masquerading as complete functionality.

## Dependency and release practices

- Verify the supported Expo/RN/native package matrix in the production app as features are integrated. Pin versions and commit the lockfile. Verify supported Android/iOS versions, changelogs, recent issues and maintenance. Avoid unnecessary libraries and automatic major upgrades; update the native stack in controlled batches with smoke tests.
- Use pnpm if compatible with the selected Expo setup; record install/build commands once they run in the app project. Keep `.env.example` free of secrets and environment-specific native config reproducible. Apply Expo prebuild changes via config plugins or explicitly maintained native projects. CI: lint, types, unit tests and native Android builds; add macOS iOS builds when available and periodic physical iOS tests.
- Use small focused commits/PRs, review changes to native config, permissions, storage migrations and security boundary. Tag release builds, record model/asset manifest, schema versions and benchmark results. Do not commit large model binaries or user documents; obtain through verified manifests or approved test assets.
- Maintain dependency, model and font license inventory and attribution. Read GPL reference projects for architecture, not copying code without assessing license obligations. Audit redistribution rights and current store rules before release; no legal or privacy certification claims without review.
- Use current Android target and store data-safety disclosures at release time; verify iOS requirements before public iOS build. No mandatory backend or analytics introduced without explicit product decision and privacy review.

## Documentation discipline

Keep six documents only for now. Put product behavior in PRODUCT, technical choices in ARCHITECTURE, screen/component rules in DESIGN, milestones and measured test gates in ROADMAP, development conventions here, and orientation in README. Record changed decisions and evidence; do not duplicate full specifications, generate prompt files or create speculative folders/modules before needed. Actual build instructions belong in README once a runnable project exists. Add a separate document only when it solves a real maintenance problem.
