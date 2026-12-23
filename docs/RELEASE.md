# Release process

## Local release-like build (emulator or device verification)

Local builds intentionally use the debug keystore so the release-like APK can be installed on the test AVD. The generated `android/` directory is not tracked.

```bash
npx expo prebuild -p android
cd android
./gradlew :app:assembleRelease -x lint -PndkVersion=28.2.13676358 -PreactNativeArchitectures=x86_64
adb install -r app/build/outputs/apk/release/app-release.apk
```

Do not publish an APK built this way.

## Signed production build

Bump `expo.version` and `expo.android.versionCode` in `app.json` for every production build unless you use EAS remote versioning with auto-increment.

The `plugins/withReleaseSigning.js` config plugin switches the release build to a real keystore only when all four variables are present. If any variable is missing it leaves the debug signing config in place, which is suitable only for local verification.

```bash
export KNOVELIQ_RELEASE_STORE_FILE=/absolute/path/release.keystore
export KNOVELIQ_RELEASE_STORE_PASSWORD=...
export KNOVELIQ_RELEASE_KEY_ALIAS=...
export KNOVELIQ_RELEASE_KEY_PASSWORD=...
npx expo prebuild -p android
cd android
./gradlew bundleRelease assembleRelease
```

Output:

- `android/app/build/outputs/bundle/release/app-release.aab`
- `android/app/build/outputs/apk/release/app-release.apk`

Verify the signature before upload:

```bash
apksigner verify --print-certs android/app/build/outputs/apk/release/app-release.apk
```

## CI

`.github/workflows/release-android.yml` is a manual workflow. It fails when the signing secrets are missing and verifies that the built APK is not debug-signed. Add these repository secrets:

| Secret | Purpose |
|---|---|
| `KNOVELIQ_RELEASE_KEYSTORE_BASE64` | Base64-encoded release keystore |
| `KNOVELIQ_RELEASE_STORE_PASSWORD` | Keystore password |
| `KNOVELIQ_RELEASE_KEY_ALIAS` | Key alias |
| `KNOVELIQ_RELEASE_KEY_PASSWORD` | Key password |

Keep the keystore and passwords outside the repository. Rotating the key after publishing requires Play App Signing or a new package identity.

## Release gate

Before publishing:

1. Run the physical-device checklist in [TESTING_ANDROID.md](../TESTING_ANDROID.md). This is still a release-owner gate.
2. Confirm `npx expo install --check` is clean.
3. Review [DEPENDENCY_DISPOSITION.md](DEPENDENCY_DISPOSITION.md) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
4. Review [PLAY_DATA_SAFETY.md](PLAY_DATA_SAFETY.md) and confirm the data-safety form matches the shipped behavior.
5. Review [PROVIDER_VALIDATION.md](PROVIDER_VALIDATION.md) and repeat controlled-endpoint checks for any provider change.
6. Confirm no unresolved Critical/High audit finding remains.
