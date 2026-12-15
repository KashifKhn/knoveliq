# Dependency disposition

Audit date: 2026-12-15. Re-run after every dependency change.

## Compatibility

`npx expo install --check` reports **no mismatches** after aligning SDK-managed packages with Expo SDK 58 patch versions.

## npm advisories

`npm audit --omit=dev` reports **7 moderate, 0 high, 0 critical**.

| Advisory group | Path | Runtime reachability assessment |
|---|---|---|
| `minimatch` (ReDoS / escape mismatch) | `expo` → `@expo/fingerprint` → `minimatch`; `expo-share-intent` → `expo` | Build/config tooling. Not on a path that parses user document content at runtime. |
| `css-what` / `css-select` (selector parsing/stack) | `react-native-svg` → `css-select` → `css-what` | SVG selector parsing. The app renders static bundled icons and gradients, not user-supplied SVG selectors. |
| `@expo/fingerprint` | Direct `expo` transitive | Build/config tooling. |

There are no high or critical advisories. Do not run `npm audit fix --force`; it proposes breaking major downgrades. Re-audit after any Expo/React Native upgrade and record the new disposition here.

This is not a full SBOM. It does not cover native library advisories, Android OS CVEs, model-weight provenance, or transitive code that `npm audit` does not model.

## Known intentional exceptions

- `llama.rn` is pinned to the current release-candidate range required by the local inference adapter. Re-evaluate on each stable release.
- `android/` is generated from `app.json` and config plugins. Do not patch it directly; use `plugins/withReleaseProguard.js` and `plugins/withReleaseSigning.js`.
