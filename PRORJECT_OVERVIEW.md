# Knoveliq — Project Overview

**Your knowledge. Your device. Your choice.**

Knoveliq is a local-first personal AI knowledge workspace for Android. It imports documents, indexes them on-device, searches them offline, and generates grounded answers locally with `llama.cpp` — or through an explicitly approved external provider. No account, no backend, no default telemetry.

The authoritative requirements live in [`Knoveliq_Developer_Docs/`](Knoveliq_Developer_Docs/README.md). This file is a concise status overview.

## Stack

- React Native + Expo development builds + Expo Router, strict TypeScript, Android first.
- Expo SQLite + SQLCipher + FTS5 for encrypted storage and keyword search.
- `llama.rn` (llama.cpp) for local generation and embeddings (GGUF).
- `expo-pdf-text-extract` (Android PDFBox) for text-PDF import; Google ML Kit for on-device image OCR; `whisper.rn` (whisper.cpp) for offline WAV speech transcription.
- `expo-share-intent` for Android/iOS share-sheet import.
- Local fonts (Fraunces, Manrope, JetBrains Mono), Private Atelier theme (Aurum Night / Ivory Atelier).

## Architecture

- Modular monolith: UI → typed use cases → repositories/engines. UI never calls SQLite, inference, or providers directly.
- One privacy gateway for every outbound request; Sealed mode is default-deny.
- Exact-payload consent: approval is bound to destination + payload digest, and local-only material is filtered out before preview/send.
- Encrypted workspace key in SecureStore; SQLCipher database; originals stored as encrypted BLOBs.
- AI Resource Manager gate serializes heavy indexing work; cancellation is cooperative.
- Replaceable adapters: LLM, embeddings, document parser, remote provider.

```
app/            Expo Router routes (tabs, chat, document, collection, settings, welcome)
src/
  components/   shared Private Atelier UI (atelier.tsx, error boundary)
  theme/        semantic tokens, both themes, text scaling
  features/     workspace state, library import/search, chats, models
  database/     schema, migrations, repositories, encrypted open/wipe
  rag/          chunker, hybrid retrieval, citations, indexer
  chat/         prompt templates, generation orchestration
  privacy/      policy gateway, exact payload builder
  providers/    OpenAI-compatible and Anthropic streaming adapters
  engines/      llama.rn generation + embedding engine
  models/       catalog, verified downloader
  resources/    AI resource gate
tests/          Node host tests (schema, import, retrieval, payload, prompts)
```

## Status against the roadmap

**M1 — foundation and first usable workflow: implemented and verified on an Android 14 emulator** (onboarding → encrypted workspace → TXT import → keyword search → open → restart persistence, including airplane mode). Physical-device release validation is still outstanding.

**M2–M6 — implemented in code, pending physical-device validation:**
- M2 Models: catalog, SHA-256 verified download, cancel, remove, default selection, model details, local generation.
- M3 Library: TXT/Markdown/PDF import, collections, dedupe, keyword indexing, reindex, delete/review, share-sheet import.
- M4 Grounded chat: scoped sources, hybrid keyword+vector retrieval, citations, preview + deep link, abstention.
- M5 Providers/privacy: OpenAI-compatible and Anthropic adapters, masked secure keys, exact-payload approval bound to mode/provider/key, format-aware endpoint test, provider edit/remove, Sealed default. Home uses HTTPS; localhost/10.0.2.2/.local HTTP is development-only.
- M6 Data/settings: themes, text size, storage overview, export (document text + chats), encrypted backup with direct save and in-place restore (native round-trip verified), multiple vaults with heavy-work admission and stale-write fencing (switch/isolation/delete verified), delete-all (DB, keys, models), temporary chats.

**Emulator verification (later features):** the following were exercised on the Android 14 emulator with a release-like APK and evidence-based checks: import review + keyword search (airplane mode), persistence across restart, Home mode switch, knowledge map, privacy audit log (receipt of a failed provider attempt and clear), personas create/attach, generation setting persistence, chat branching, Study self-grading, document summary hand-off, save-answer-as-note, JSON chat export, device benchmark, archive/unarchive, both themes, largest text, and reduce motion.

**OCR verification (ML Kit):** a generated high-contrast image was recognized on-device ("Knoveliq OCR test / zephyr quasar 2026 / ofline text recognition"), reviewed, imported as a text document, indexed, and listed in the Library. The same flow succeeded in airplane mode. Two issues were found and fixed: R8 stripped ML Kit's reflection-loaded registrars in release builds (now covered by `plugins/withReleaseProguard.js`, applied through `expo prebuild`), and the Library's non-scrolling page hid the new import actions (now scrolls).

**Camera OCR and benchmark verification:** the camera permission flow, system camera capture and ML Kit hand-off were exercised end to end on the emulator (the virtual scene correctly produced the "no readable text" state). The Device benchmark measured SmolLM2 360M at ~1.5 s model load, ~3.7 s to first token and ~8.1 tokens/sec across 89 tokens on the emulator; these are emulator measurements, not phone guarantees.

**Voice verification (whisper.rn):** Whisper Tiny English was installed through the verified model catalog, then a synthesized WAV fixture was transcribed on-device (online and in airplane mode) to "Hello this is enough line voice test." The transcript was reviewed, saved to Study → Notes, and handed off to a new chat with the text prefilled. Build issues found and fixed: whisper.rn pulls Node's `buffer` (now polyfilled in `metro.config.js`) and needs an R8 keep rule (added to `plugins/withReleaseProguard.js`). Input is currently file-based WAV; live microphone capture is not included.

**Generation verification (SmolLM2 360M + Qwen2.5 1.5B installed):** on-device local generation produced answers with recorded local model metadata; document-grounded retrieval supplied the source and the answer stayed grounded in it; installing a changed file with the same name advanced it to revision 2 and replaced its text; in-session model switching updated the chat model; and two-model comparison produced real answers and timings (SmolLM2 ≈6.0 s, Qwen2.5 ≈11.0 s). A crash when pressing Stop (calling `.catch` on a native `stopCompletion()` that returned undefined) was found on-device, fixed with a guarded promise boundary, and re-verified: Stop now ends in a `Stopped` state with no crash. Because the small models paraphrase or rewrite `[S1]`, answer cards now persist and show a clearly labelled *retrieved sources* footer with revision locators. That was verified end to end: the chip opened the source preview (`S1 · Revision 2`), and after re-importing a third revision the answer showed "Source updated … changed since this answer" — so citations and stale-source UI now work even when the model omits exact labels.

**Later feature milestones (started):**
- Chat organization: pin, archive, search, Active/Archived filtering, branch a conversation from any message into a new chat, save an answer as a study note, and export a chat as JSON.
- Personas: saved instruction sets attachable per chat; they layer on top of the grounding and citation rules.
- Memory: inspectable, opt-in saved facts that are added to new answers, editable/deletable, and only leave the device inside an approved exact payload.
- Generation controls: temperature, top-p and maximum answer length, persisted locally and applied to local generation and approved provider payloads.
- Library: review-before-import (format, size and passage estimate, with a private-import choice); on-device OCR via ML Kit from a camera photo or picked image, with editable review before import (the image itself is not retained); bookmarks and text-range highlights with jump-to and remove; PDFs can switch between extracted text and an original-layout renderer (decrypted to a private temp file on demand and deleted when leaving the view); one-tap grounded summaries via the document chat.
- Knowledge map: on-device constellation of documents, collections, shared files and private items.
- Model comparison: run the same prompt sequentially on two installed generation models and compare answers and elapsed time.
- Device benchmark: median keyword-search and library-listing latency, plus load time, time to first token and tokens per second from an installed generation model.
- Voice: on-device WAV speech-to-text with whisper.cpp (Whisper Tiny English), editable review, and hand-off to a chat or a study note; audio is not uploaded.
- Accessibility: an explicit reduce-motion preference (respected by the Gem shimmer) alongside the two themes and three text sizes.
- Study: saved notes, saved prompts (reusable in chat), flashcards and quiz items with self-graded review results.
- Security: PIN app lock (re-arms on background; SecureStore-backed hash).
- Privacy: local outbound audit log recording destination, provider, model, payload digest, outcome and status for every provider attempt or block — never message content.
- Data: passphrase-encrypted backup/restore (scrypt + XChaCha20-Poly1305) covering documents, chats, bookmarks, highlights and study items; installed models and provider settings are kept.
- Sources: revision tracking — re-importing a changed file with the same name stores the prior revision, increments the document revision and keeps citations tied to the revision they used. Migration v8 adds a document-search UPDATE trigger (and rebuilds the index), so library keyword search sees the newest revision text. Migration v12 persists the retrieved passages separately from model-chosen citations, so answers show resolvable *retrieved sources* chips even when a model omits the exact label; answers surface stale citations (a source re-imported after the answer) and revision conflicts.

## Must-have coverage (PRODUCT FR-01–FR-18)

Implemented: account-free onboarding, persistent sessions with rename/delete/ordering/scope, general + document + mixed chat, stream/stop/edit/regenerate, model switching with recorded destination/model, validated picker + share import, collection CRUD and unlink-vs-delete, indexing progress/cancel/retry/reindex, keyword + semantic retrieval with scope filters and keyword-only labeling, resolvable citations and abstention, source preview/original viewer, model catalog/verification/lifecycle, provider adapter with consent, central privacy enforcement including collection-level local-only, temporary chats with retention disclosure, encrypted data/keys/export/delete-all, both themes with scalable text, cancellation and recovery states.

Known gaps / next steps:
- Physical Android device validation and performance metrics (RAM, tokens/sec, indexing latency, thermal). The in-app benchmark measures search/list latency on the emulator; generation metrics need a physical device and installed generation models.
- Remaining deferred milestones: live microphone voice capture, encrypted device sync, iOS release. Image OCR (photo and picker) and file-based WAV transcription are implemented and emulator-verified. The AVD runs with `-no-audio`, and Expo Audio records AAC rather than the PCM whisper needs, so live capture needs a PCM capture module and a physical device. Encrypted device sync has a design in `docs/DEVICE_SYNC_DESIGN.md` but is not implemented; it needs transport/pairing and two-device validation.
- Model comparison and local generation are verified with two installed models. Small models still show weak citation-format adherence; the retrieved-source footer keeps citations resolvable, but answer entailment and generation quality need a physical-device evaluation corpus.

## Run and test

```bash
npm ci
npm run typecheck      # strict TypeScript
npm test               # 234 host tests (schema, import, retrieval, vector SQL, excerpts, keyword phrases, payload, prompts, backup crypto, revisions, search sync, citation health, knowledge map, audit/personas, memory, retrieved sources, OCR naming, voice text, load guard, model verification, key policy, effective mode, PIN hash format, sufficiency)
npm run eval:rag       # deterministic lexical retrieval/abstention harness
npm run android:smoke  # release-APK smoke pass (requires emulator-5554)
```

Native development (Expo dev client):

```bash
npx expo start --dev-client
npx expo run:android
```

Release-like offline build (override to an installed NDK if the default one is incomplete; this machine uses 28.2.13676358):

```bash
cd android
./gradlew :app:assembleRelease -PndkVersion=28.2.13676358
```

Output: `android/app/build/outputs/apk/release/app-release.apk`.

## Privacy and security notes

- Sealed mode makes no app-initiated network calls; downloads and remote AI require explicit user action/approval.
- Local-only documents and private collections are excluded from every remote payload; approval is invalidated when the payload or destination changes.
- Workspace key and provider key live in SecureStore; the database and stored originals are encrypted; delete-all removes the database, keys and downloaded models.
- Original-layout PDF viewing writes a decrypted copy to the app's private cache only while the view is open and deletes it on exit.
- Shared-file plaintext copies are deleted after import.

## Repository conventions

- Treat `stitch_knoveliq_ui_ux_design_system/` as read-only visual reference.
- Use the root npm scripts and lockfile; install Expo-managed packages with `npx expo install`.
- Keep screens short and delegate business logic to typed use cases; no comments unless a constraint is non-obvious.
- Commit only when explicitly requested.
