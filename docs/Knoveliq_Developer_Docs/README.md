# Knoveliq

**Your knowledge. Your device. Your choice.**

Knoveliq is a local-first personal AI knowledge workspace. It runs document retrieval, indexing and local AI on the phone after required assets are installed, and lets users explicitly opt into external AI providers or their own servers.

**Documentation baseline:** v0.5 · 2026-12-15 · M1 emulator-verified; physical release validation pending. Android first; iOS later. English first. Free app initially; users may pay their chosen API provider. Product name selected; legal and store clearance remains pending. Current implementation and verification status live in the [engineering audit](../KNOVELIQ_ENGINEERING_AUDIT.md) and [release guide](../RELEASE.md).

## Read before implementation

| File | Responsibility |
|---|---|
| [PRODUCT.md](docs/PRODUCT.md) | Product scope, user flows, functional requirements and priorities |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Technical decisions, stack, system boundaries, RAG, AI engines, data and privacy architecture |
| [DESIGN.md](docs/DESIGN.md) | Approved Private Atelier visual direction, theme tokens, components, navigation and screen inventory |
| [ROADMAP.md](docs/ROADMAP.md) | Production milestones, end-to-end workflows, device validation and release gates |
| [BEST_PRACTICES.md](docs/BEST_PRACTICES.md) | Coding conventions, security, testing, performance and dependency maintenance |

These six files replace the earlier fragmented planning documents. Keep the relevant requirements in their owning document; do not create parallel copies or separate prompt documents. Treat the supplied [Stitch exports](../stitch_knoveliq_ui_ux_design_system/) as read-only references. Use the PNGs as the primary visual reference, and consult the HTML for details the PNGs do not show or for screens without a PNG.

## Working decisions

- React Native + Expo development builds + strict TypeScript; Android-first implementation, periodic iOS validation.
- Modular monolith; no mandatory account, server, analytics or cloud storage.
- Native inference via llama.rn/llama.cpp; local embeddings; whisper.rn candidate for offline speech.
- Expo SQLite + SQLCipher + FTS5 + sqlite-vec is the first storage candidate; verify the combined build before adopting it.
- Application-owned engine interfaces, centralized AI Resource Manager, centralized Privacy Policy Engine.
- Private Atelier: Aurum Night and Ivory Atelier; Champagne Gold, warm obsidian, ivory and plum. Fraunces, Manrope, JetBrains Mono; signature faceted gem.

## Start here

1. Start [M1](docs/ROADMAP.md#m1--production-foundation-and-first-usable-workflow) in the production Knoveliq project. Set up native Android builds, routing, both themes, encrypted persistence and the network policy.
2. Connect the first workflow end to end: onboard without a model → import a TXT file → index and search offline → open the result → restart and verify persistence. Use a physical Android build of the same project to verify it.
3. Deliver the remaining workflows in the milestone order: models and chat, library and original viewing, grounded answers and citations, providers and consent, settings and data controls, and the later feature groups. Validate native dependencies and device limits alongside each feature.

## Run the current app

From the project root, use a Node version listed in `package.json`, the Android SDK and a connected Android device. Check device availability with `adb devices -l`.

```bash
npm ci
npm run typecheck
npm test
npm run android
```

Use `npm start` to restart Metro for an installed development build. For the offline device check, use `npm run android -- --variant release` to build with the JavaScript bundle included. Skip model setup, select a local UTF-8 `.txt` file (up to 256 KB), search for a word it contains, open the result, and force-stop and reopen Knoveliq to confirm the file remains searchable. Repeat with airplane mode enabled and check both themes in Settings.

The host tests use Node SQLite for import and search logic. They do not validate SQLCipher, the Android picker, or on-device accessibility; verify those on a native build.
