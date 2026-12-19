#!/usr/bin/env bash
set -euo pipefail

SDK_ROOT="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-/usr/local/lib/android/sdk}}"
CMDLINE_TOOLS="$(find "$SDK_ROOT/cmdline-tools" -maxdepth 2 -type d -name bin 2>/dev/null | sort | tail -n 1)"
if [ -z "$CMDLINE_TOOLS" ]; then
  echo "Android cmdline-tools not found under $SDK_ROOT" >&2
  exit 1
fi

export PATH="$CMDLINE_TOOLS:$SDK_ROOT/platform-tools:$PATH"
if [ -n "${GITHUB_ENV:-}" ]; then
  echo "ANDROID_HOME=$SDK_ROOT" >> "$GITHUB_ENV"
  echo "ANDROID_SDK_ROOT=$SDK_ROOT" >> "$GITHUB_ENV"
  echo "$CMDLINE_TOOLS" >> "$GITHUB_PATH"
  echo "$SDK_ROOT/platform-tools" >> "$GITHUB_PATH"
fi

sdkmanager --version
yes | sdkmanager --licenses >/dev/null || true
sdkmanager --install "ndk;27.1.12297006" "platforms;android-36" "build-tools;36.0.0"
