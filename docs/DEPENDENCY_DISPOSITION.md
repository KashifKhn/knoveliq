# Dependency disposition

Audit date: 2026-12-23. Re-run after every dependency change.

## Compatibility

`npx expo install --check` reports **no mismatches** after aligning SDK-managed packages with Expo SDK 58 patch versions.

## npm advisories

`npm audit --omit=dev` reports **4 moderate, 16 high, 0 critical** package entries, corresponding to 9 unique moderate and 3 unique high advisories. The CI/release gate runs `node scripts/audit-gate.mjs`, which fails on any unreviewed high or critical advisory and requires this file to stay in sync with the allowlist.

| Advisory | Package / path | Runtime reachability assessment |
|---|---|---|
| `GHSA-42h4-gpjh-8xhf`, `GHSA-67qx-9g9r-35qr` | `domutils` via `react-native-svg` → `css-select` → `domutils` | App renders static bundled icons and gradients; it does not parse untrusted SVG or DOM/feed trees at runtime. No fixed version is available without breaking downgrades. |
| `GHSA-rwwr-mcmf-whxp` | `plist` via `xcode` → `simple-plist` → `@expo/config-plugins` | Build/config tooling used by Expo prebuild; not a runtime path that parses untrusted documents. No fixed version is available without breaking downgrades. |
| `GHSA-4x64-245j-54h4`, `GHSA-2xp8-p559-r942`, `GHSA-9j36-46c5-8qff` | `css-what` via `react-native-svg` | Moderate; same static-SVG context. |
| `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4` | `minimatch` via `expo` → `@expo/fingerprint` | Moderate; build/config glob tooling, not user document content. |

Do not run `npm audit fix --force`; it proposes breaking major downgrades. Re-audit after any Expo/React Native upgrade and update this disposition and the allowlist in `scripts/audit-gate.mjs`.

This is not a full SBOM. It does not cover native library advisories, Android OS CVEs, model-weight provenance, or transitive code that `npm audit` does not model.

## Known intentional exceptions

- `llama.rn` is pinned to the current release-candidate range required by the local inference adapter. Re-evaluate on each stable release.
- `android/` is generated from `app.json` and config plugins. Do not patch it directly; use `plugins/withReleaseProguard.js` and `plugins/withReleaseSigning.js`.
