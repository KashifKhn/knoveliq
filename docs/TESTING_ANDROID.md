# Android Emulator Testing Guide

A repeatable procedure for verifying Knoveliq on the Android emulator. Written for agents and humans: use it for a whole-app pass or before merging any new screen, flow, or native integration.

The goal is **evidence-based verification**: every claim about behavior comes from a real interaction and an observed result, not from reading the code or guessing from a screenshot.

## Project defaults

| Item | Value |
| --- | --- |
| Emulator AVD | `my_emulator` (do not wipe it, do not create a new AVD) |
| Launcher | `~/launch_emulator.sh` (KVM, `-gpu host`, `-memory 6144`) |
| ADB serial | `emulator-5554` |
| App ID | `dev.kashifkhan.knoveliq` |
| Activity | `.MainActivity` |
| Deep-link scheme | `knoveliq:///` |
| Fixtures | push to `/sdcard/Download/` |
| APK (release-like) | `android/app/build/outputs/apk/release/app-release.apk` |
| Screenshots | `/tmp/opencode/*.png` |

## Build variants

Expo Go cannot load this project's native modules (SQLCipher, `llama.rn`, PDFBox, `react-native-pdf`). Use one of the two build types below.

| Variant | Use it for | Command |
| --- | --- | --- |
| **Release-like** (default) | Behavior verification and production parity. Bundled JS, R8/minify, no Metro. | `assembleRelease` + `adb install -r` |
| **Development build** | Fast iteration while editing JS, with Metro and hot reload. | `npm start` + `npm run android` |

**All emulator verification in this repository so far used release-like builds**, not a Metro-backed development build. Choose the release-like build unless you specifically need live reload.

## 1. Start the emulator

```bash
~/launch_emulator.sh
adb devices
```

The screen sleeps aggressively. Wake it before any interaction:

```bash
adb -s emulator-5554 shell input keyevent 224
adb -s emulator-5554 shell input keyevent 82
```

A screenshot that is only a few KB or fully black means the screen is off — wake and retake. Do not diagnose an app problem until the screen is confirmed awake.

## 2. Build the APK

Release-like build (workdir `android/`). If the default NDK install is incomplete, pass an installed NDK (this machine uses `28.2.13676358`); the emulator only needs `x86_64`:

```bash
./gradlew :app:assembleRelease -x lint \
  -PndkVersion=28.2.13676358 \
  -PreactNativeArchitectures=x86_64
```

- Incremental JS-only changes: roughly 25–50 s.
- First build or after adding a native module: several minutes.
- Output: `android/app/build/outputs/apk/release/app-release.apk`.
- The native `android/` directory is generated from `app.json`/config plugins and is not tracked. Run `npx expo prebuild -p android` first on a fresh clone.

Development build (only if Metro is available):

```bash
npm start        # expo start --dev-client
npm run android  # builds/installs the debug dev-client APK
```

## 3. Install and launch

```bash
adb -s emulator-5554 install -r app/build/outputs/apk/release/app-release.apk
adb -s emulator-5554 shell am start -n dev.kashifkhan.knoveliq/.MainActivity
adb -s emulator-5554 shell pidof dev.kashifkhan.knoveliq
```

`install -r` preserves app data within the same package ID. A package-ID change (for example from `app.knoveliq.mobile` to `dev.kashifkhan.knoveliq`) cannot upgrade in place: uninstall the old package first, which deletes its app data. To start from a clean state, use the in-app delete-all flow or uninstall first. Capture a logcat baseline and watch for crashes:

```bash
adb -s emulator-5554 logcat -d | grep -iE "fatal|exception|anr" | tail -20
```

## 4. Interact with the UI

Never tap estimated pixel coordinates taken from a screenshot — they are frequently 70–140 px off. Always read the accessibility tree and tap node centers.

```bash
adb -s emulator-5554 shell uiautomator dump /sdcard/ui.xml
adb -s emulator-5554 shell cat /sdcard/ui.xml
```

From the dump, find the node's `content-desc` (best), `text`, or `resource-id`, then compute the center of its `bounds="[x1,y1][x2,y2]"` and tap it:

```bash
adb -s emulator-5554 shell input tap <center_x> <center_y>
```

Guidelines:

- Prefer stable identifiers. If a control has no useful `content-desc`, adding one improves both testability and accessibility.
- Re-dump after navigation, scrolling, theme changes, or text-size changes — bounds move.
- Scroll with `input swipe` inside a list, then re-dump.
- Screenshots are evidence only; use the tree to locate and confirm state.
- Wait for transitions (`sleep 1–6`) and re-dump instead of tapping repeatedly. Import, indexing, scrypt, and PDF rendering take seconds.
- Alerts are system dialogs: dump them and tap by their button text (`OK`, `CANCEL`, `RESTORE`).

Text entry:

```bash
adb -s emulator-5554 shell input tap <field_center_x> <field_center_y>
adb -s emulator-5554 shell input text "text with%sseparated%swords"
adb -s emulator-5554 shell input keyevent 4   # hide keyboard / back
```

Back behavior: `input keyevent 4` sends hardware back. It closes the keyboard first, then navigates. Prefer in-app back controls when testing navigation state.

Deep links restart the activity; use them for fast route access but expect state reset:

```bash
adb -s emulator-5554 shell am start -a android.intent.action.VIEW -d "knoveliq:///settings"
```

## 5. Test plan: any new page

Run this checklist for every page or flow before calling it verified.

1. **Reachability** — navigate to it from every entry point (tab, deep link, list item, empty state).
2. **States** — loading, empty, populated, and failure. Force a failure where practical (missing file, wrong passphrase, offline provider, deleted document).
3. **Primary action** — perform it end to end and confirm the visible result, not just that the button responded.
4. **Persistence** — kill the app (`am force-stop`), relaunch, and confirm the result survives. Repeat after `install -r` when the change touches storage.
5. **Offline** — enable airplane mode (`adb shell cmd connectivity airplane-mode enable`) and confirm local features still work and nothing attempts a network call.
6. **Both themes** — switch Aurum Night and Ivory Atelier; look for unreadable text, wrong surfaces, and invisible borders.
7. **Largest text** — set Larger text and check for clipping, overlap, unreachable buttons, and broken layout.
8. **Touch targets** — controls should be at least 48dp and reachable one-handed.
9. **Back/navigation** — back returns to the expected screen and preserves the previous state.
10. **Logcat** — no fatal exceptions, ANRs, or repeated render errors during the flow.
11. **Cleanup** — remove test fixtures and reset settings you changed.

For a whole-app pass, walk the tab bar (Home, Chats, Library, Models), then Settings, Study, document/collection/chat detail screens, and finally import/export/backup/lock flows.

## 6. Persistence, offline, and security checks

- Restart persistence: force-stop, relaunch, and reopen the item. Verify data, not just that the list renders.
- Reinstall persistence: `adb install -r` must not lose workspace data.
- Sealed mode: airplane mode on; keyword search and local features must work. Verify logcat shows no outbound attempts.
- Encrypted backup round-trip: create a backup, note the share-sheet filename, then restore it and verify counts and content.
- App lock: set a PIN, background the app, return, and confirm the lock screen. Wrong PIN must fail; correct PIN must unlock.

## 7. Known emulator traps

- **Screen sleeps constantly.** Wake with `keyevent 224` + `82`; black screenshots are usually this, not a crash.
- **System pickers and share sheets recreate the Activity.** Returning from DocumentsUI or the share sheet can reset navigation and re-arm the app lock. Re-navigate and unlock; do not report it as a data-loss bug.
- **App lock re-arms on background by design.** For multi-step external flows, either disable the lock first or budget an unlock step.
- **The emulator is not rooted.** App-private cache and databases are unreadable via adb. Use `/sdcard/Download` for fixtures and generate test artifacts through the app.
- **File-picker filters matter.** Unsupported files appear greyed out; tile positions depend on the filter and file count. Always dump before tapping.
- **Toasts disappear.** Use screenshots only for transient confirms; verify durable state in the UI or database-backed screen.
- **Do not wipe `my_emulator` or create new AVDs.** The AVD carries the installed app, fixtures, and test data.
- **The AVD is launched with `-no-audio`.** Microphone-dependent features cannot be validated here; use file-based audio for whisper tests and a physical device for live capture.

## 8. Host checks first

Run these before touching the device; they catch most logic errors cheaply:

```bash
npm run typecheck
npm test
npm run eval:rag
```

After installing a release-like APK, run the scripted smoke pass:

```bash
npm run android:smoke
```

It launches the app, skips onboarding when present, checks Home/Settings/Privacy/Library/Knowledge Search/Models, Providers and provider setup (both API formats), Workspaces, workspace creation and the backup/restore entry point, writes screenshots to `/tmp/opencode/smoke-*.png`, and fails on a missing state or an app crash.

After a device pass, report what changed, what was verified with evidence, and what remains blocked or unverified.

## 9. Physical-device release pass

The emulator is useful for workflow and regression checks, but release claims need physical hardware. Record the following before calling a release validated.

**Record first**

| Item | Note |
| --- | --- |
| Device / chipset / GPU | Model, SoC, GPU, physical RAM, free storage |
| OS / SDK | Android version, SDK level, security patch |
| App build | Version, APK hash, release-like build, R8 enabled |
| Model | Catalog ID, quantization, SHA-256, context, threads/acceleration |
| Corpus | Document count/types/pages, languages, synthetic content only |

**Measure with the in-app Device benchmark**

The app's Device benchmark measures workspace search/list latency and, when a generation model is installed, load time, time to first token, tokens and tokens per second on a fixed prompt. Record five runs (cold/warm) and report median and range. Also measure indexing documents per minute, retrieval latency, peak/resident memory, battery and thermal trend with the platform profiler; the app does not expose those itself.

**Release checklist**

- [ ] Airplane-mode fresh launch after setup: import, keyword search, document chat, citations and persistence.
- [ ] With no generation or embedding model installed: import, keyword search and scoped search work and are labelled keyword-only.
- [ ] Citation chip opens the exact source/revision/locator; re-importing changes the revision and shows the stale warning.
- [ ] Original-layout PDF viewing leaves no persistent plaintext after normal use, cancellation or process death.
- [ ] Share-sheet import, camera OCR and file-based WAV transcription on real sensors/microphone.
- [ ] App lock: set, background, wrong PIN fails, correct PIN unlocks, disable works.
- [ ] Encrypted backup and restore round-trip preserves documents, chats, study items and provenance.
- [ ] Create a second vault, verify isolated documents/chats, switch back to the original vault and verify its data, then delete the second vault.
- [ ] Attempt a vault switch while indexing or generation is active; it must be blocked with an actionable message and no cross-vault write.
- [ ] Both themes, largest text, reduce motion, 48dp targets and screen-reader traversal.
- [ ] Network capture: zero app-initiated traffic in Sealed; OpenAI-compatible and Anthropic approval payloads match exactly; streaming works; denied/changed mode or provider invalidates approval.
- [ ] Home endpoint policy: HTTPS for LAN servers; localhost/10.0.2.2/.local HTTP only for development.
- [ ] Delete-all removes database, keys, originals and downloaded models; restart shows a clean welcome.
- [ ] Two-device sync per [DEVICE_SYNC_DESIGN.md](DEVICE_SYNC_DESIGN.md) (when implemented).
- [ ] No unresolved crash, data-loss, privacy or citation-integrity defect.

Set numeric thresholds from measured baselines for each supported tier; do not publish unmeasured speed or capability claims.

