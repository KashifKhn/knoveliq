# Knoveliq

**Your knowledge. Your device. Your choice.**

Knoveliq is a local-first, encrypted AI knowledge workspace for Android. Import PDFs, TXT and Markdown files, index them on-device, search them offline, and generate grounded answers locally with `llama.cpp` — or through an explicitly approved external provider. No account, no backend, no default telemetry.

## Highlights

- **Offline by default.** Sealed mode makes no app-initiated network calls. Keyword search works with no model installed.
- **Encrypted at rest.** Workspace data lives in SQLCipher; keys live in SecureStore; original files are stored as encrypted BLOBs.
- **Grounded answers.** Retrieved passages carry revisions and citations that deep-link back to the source document.
- **Consent-gated remote AI.** Every outbound request passes a single privacy gateway; approval is bound to the exact payload and destination, and local-only material is excluded before preview.
- **Account-free.** Onboarding, search and local chat require no sign-in.

## Features

- **Library** — PDF/TXT/Markdown import, share-sheet import, on-device OCR (ML Kit) from a photo or picked image with review before import, collections (including private collections), duplicate detection, revision history, bookmarks and text highlights, keyword + semantic indexing, and an original-layout PDF viewer alongside extracted text.
- **Chat** — general, document-grounded and mixed chats; streaming with stop/regenerate; citations, retrieved-source chips with revision locators, source preview and stale-source warnings; abstention when evidence is weak; temporary chats; rename, pin, archive, search, branch, save-answer-as-note, JSON export and per-chat scope.
- **Assistant** — reusable personas, inspectable opt-in memory, generation controls (temperature, top-p, max answer length), two-model comparison, a device benchmark (workspace latency plus load/time-to-first-token/tokens-per-second) and an on-device knowledge map of documents and collections.
- **Voice** — on-device WAV speech-to-text with whisper.cpp (Whisper Tiny English); review the transcript before asking in chat or saving it as a note. Audio is not uploaded.
- **Models** — GGUF catalog, SHA-256 verified downloads, cancel/remove, default selection, and local generation through `llama.rn`.
- **Providers** — OpenAI-compatible and Anthropic cloud or home server endpoints, masked secure keys, format-aware endpoint test, edit/remove, exact-payload approval and a local outbound audit log. Home servers use HTTPS; localhost/10.0.2.2/.local HTTP is allowed for development.
- **Study** — saved notes, reusable prompts, flashcards and quiz items with self-graded review results.
- **Security & data** — PIN app lock (re-arms on background), passphrase-encrypted backup/restore (scrypt + XChaCha20-Poly1305), JSON export, and delete-all for data, keys and models.
- **Interface** — Private Atelier design with Aurum Night and Ivory Atelier themes, bundled fonts, scalable text, a reduce-motion option, mode seal and bottom-sheet primitives.

## Stack

| Layer | Choice |
| --- | --- |
| App | React Native 0.88 + Expo 58 development builds, Expo Router, strict TypeScript |
| Storage | Expo SQLite + SQLCipher + FTS5 |
| On-device AI | `llama.rn` (`llama.cpp`) for generation and embeddings |
| Documents | `expo-pdf-text-extract` (Android PDFBox), `react-native-pdf` for original layout |
| OCR | Google ML Kit text recognition (on-device, image import) |
| Speech | `whisper.rn` (whisper.cpp), file-based WAV transcription |
| Sharing | `expo-share-intent` |
| Crypto | `@noble/ciphers` (XChaCha20-Poly1305), `@noble/hashes` (scrypt) |

Android is the first target; an iOS release is deferred.

## Architecture

A modular monolith: UI → typed use cases → repositories/engines. The UI never calls SQLite, inference, or providers directly.

```
app/                      Expo Router routes (welcome, tabs, chat, document, collection, study, settings)
src/
  components/             shared Private Atelier UI and error boundary
  theme/                  semantic tokens, both themes, text scaling
  features/               workspace state, library, chats, models, backup, lock
  database/               schema, migrations, repositories, encrypted open/wipe
  rag/                    chunker, hybrid retrieval, citations, indexer
  chat/                   prompt templates, generation orchestration
  privacy/                policy gateway, exact payload builder
  providers/              OpenAI-compatible and Anthropic streaming adapters
  engines/                llama.rn generation engine
  models/                 catalog, verified downloader
  resources/              AI resource gate (serializes heavy indexing)
  format.ts               shared count formatting
tests/                    Node host tests (schema, import, retrieval, payload, backup, prompts)
docs/                     developer docs and read-only UI/UX reference
```

Key invariants:

- One privacy gateway for every outbound request; Sealed mode is default-deny.
- Exact-payload consent: approval invalidates when the payload or destination changes.
- The AI Resource Manager serializes heavy indexing; cancellation is cooperative.
- Adapters are replaceable: LLM, embeddings, document parser, remote provider.

## Getting started

Prerequisites: Node `^22.13 || ^24.3 || ^26 || >=27`, npm, JDK 17, and the Android SDK (or Android Studio). Expo Go cannot load the custom native modules: use a development build for live-reload iteration, or a release-like build for production-parity verification. See [Android emulator testing](docs/TESTING_ANDROID.md).

```bash
npm ci
npm run typecheck
npm test          # 234 host tests
npm run eval:rag  # deterministic retrieval/abstention harness
```

Run the Android app:

```bash
npm start         # Expo dev client
npm run android   # build and install on a connected device
```

Release-style build (the native `android/` project is generated, not tracked):

```bash
npx expo prebuild -p android
cd android
./gradlew :app:assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`. If your environment has a partial or mismatched NDK install, pass the installed version explicitly with `-PndkVersion=<version>`.

## Status

- **M1 — foundation and first usable workflow:** implemented and verified on an Android 14 emulator (onboarding → encrypted workspace → TXT import → keyword search → open → restart persistence, including airplane mode).
- **M2–M6:** implemented in code, pending physical-device validation — models, library, grounded chat, providers/privacy, and data/settings.
- **Later features:** chat organization and branching, personas, memory, generation controls, model comparison, device benchmark, knowledge map, bookmarks/highlights, original PDF layout, study tools with self-graded review, PIN lock, encrypted backup/restore, privacy audit log, and revision-aware stale-citation messaging.
- **Workspaces & restore:** multiple encrypted vaults can be created, switched and deleted; heavyweight AI/import/backup work blocks switching, and stale writes are fenced by a vault epoch. Encrypted backup and in-place restore are enabled, with a direct “Save to Downloads” flow verified together with a delete-and-restore round-trip on the release APK.
- **Release engineering:** signed-release CI workflow, dependency disposition, third-party notices, a scripted release-APK smoke pass, a deterministic RAG/abstention harness, a Play data-safety draft, and provider validation evidence. Store secrets and physical-device sign-off remain owner tasks.
- **On-device generation:** verified with SmolLM2 360M and Qwen2.5 1.5B — local answers, grounded document retrieval, revision re-import, retrieved-source citations, stale-source warnings, in-session model switching and two-model comparison. A Stop crash from an unguarded native promise was found and fixed.
- **On-device OCR:** image and camera capture via ML Kit, reviewed before import, verified online and in airplane mode. Release builds include R8 keep rules supplied by `plugins/withReleaseProguard.js`; a Library layout bug that hid new import actions was also fixed by making the page scroll.
- **Benchmarks:** the Device benchmark now reports workspace search/list latency and, with a generation model installed, load time, time to first token, tokens and tokens per second. On the emulator, SmolLM2 360M measured ~1.5 s load, ~3.7 s to first token and ~8 tok/s.
- **On-device voice:** Whisper Tiny English transcribed a WAV fixture locally, online and in airplane mode; the transcript was saved as a study note and handed off to a chat. Release builds need the whisper keep rule (also in `plugins/withReleaseProguard.js`) and `metro.config.js` supplies the `buffer` polyfill it requires. Live microphone capture is not included yet.

Known gaps / next steps:

- Physical Android device validation and performance metrics (RAM, tokens/sec, indexing latency, thermal).
- Live microphone voice capture (the emulator is launched with `-no-audio`, and Expo Audio records AAC rather than the PCM whisper needs), encrypted device sync, and iOS release. A sync design is documented in [DEVICE_SYNC_DESIGN.md](docs/DEVICE_SYNC_DESIGN.md) but not implemented.
- Small models often omit or rewrite the exact `[Sx]` label; answers therefore show a clearly labelled retrieved-source footer so citations and stale-source warnings remain resolvable. Generation quality itself still needs a physical-device evaluation corpus.

See [PRORJECT_OVERVIEW.md](PRORJECT_OVERVIEW.md) for the current status summary.

## Privacy and security

- Sealed mode makes no app-initiated network calls; downloads and remote AI require explicit user action and approval.
- Local-only documents and private collections are excluded from every remote payload.
- Home network endpoints use HTTPS; HTTP is limited to localhost, 10.0.2.2 and `.local` hosts for development.
- Workspace and provider keys live in SecureStore; the database and stored originals are encrypted.
- Original-layout PDF viewing writes a decrypted copy to the app's private cache only while the view is open and deletes it on exit (and at startup).
- Shared-file plaintext copies are deleted after import.
- Delete-all removes the database, keys, indexes and downloaded models.

## Documentation

- [Developer docs](docs/Knoveliq_Developer_Docs/README.md) — product scope, architecture, design, roadmap and engineering rules. This is the authoritative source.
- [Android emulator testing](docs/TESTING_ANDROID.md) — build, install, evidence-based UI testing, and the physical-device release pass.
- [Encrypted device sync design](docs/DEVICE_SYNC_DESIGN.md) — pairing, encryption, consent and conflict plan (design only).
- [Release process](docs/RELEASE.md) — signing, CI, and release gates.
- [Play data safety draft](docs/PLAY_DATA_SAFETY.md) — store disclosure working draft and review checklist.
- [Provider validation](docs/PROVIDER_VALIDATION.md) — OpenAI-compatible/Anthropic controlled-endpoint evidence.
- [Project overview](PRORJECT_OVERVIEW.md) — concise status and coverage summary.
- [UI/UX design reference](docs/knoveliq_ui_ux_design_system/) — read-only visual reference; PNGs lead visual decisions.

## Contributing

Focused issues and pull requests are welcome. Please:

- Follow Conventional Commits (`type(scope): summary`).
- Run `npm run typecheck` and `npm test` before opening a PR.
- Keep screens short, delegate logic to typed use cases, and keep UI away from SQLite, inference, and provider APIs directly.
- Preserve the privacy model: no app-initiated network traffic in sealed mode, and no local-only material in remote payloads.

## License

Proprietary; all rights reserved. See [LICENSE](LICENSE) and [third-party notices](docs/THIRD_PARTY_NOTICES.md). Publishing requires the release-owner decisions in [docs/RELEASE.md](docs/RELEASE.md).
