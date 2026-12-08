const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = 'Knoveliq release keep rules';
const RULES = `
# ${MARKER}: applied to generated android/app/proguard-rules.pro at prebuild.
-dontwarn com.gemalto.jp2.**
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.gms.internal.mlkit_vision_text_common.** { *; }
-keep class com.google.android.gms.internal.mlkit_vision_common.** { *; }
-dontwarn com.google.mlkit.**
-keep class com.rnwhisper.** { *; }
`;

module.exports = function withReleaseProguard(config) {
  return withDangerousMod(config, ['android', async (cfg) => {
    const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
    let contents = '';
    try {
      contents = await fs.promises.readFile(file, 'utf8');
    } catch {
      return cfg;
    }
    if (!contents.includes(MARKER)) {
      await fs.promises.writeFile(file, contents + RULES);
    }
    return cfg;
  }]);
};
