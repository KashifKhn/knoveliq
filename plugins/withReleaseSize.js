const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const MARKER = 'Knoveliq release size rules';
const EXCLUDES = [
  '**/x86/**',
  '**/x86_64/**',
  '**/armeabi-v7a/**',
  '**/librnllama_v8_2_dotprod_i8mm_hexagon_opencl.so',
  '**/librnllama_jni_v8_2_dotprod_i8mm_hexagon_opencl.so',
  '**/librnllama_v8_2_i8mm.so',
  '**/librnllama_jni_v8_2_i8mm.so',
  '**/librnllama_v8_2.so',
  '**/librnllama_jni_v8_2.so',
];

module.exports = function withReleaseSize(config) {
  return withDangerousMod(config, ['android', async (cfg) => {
    if (process.env.KNOVELIQ_RELEASE_SLIM !== '1') return cfg;

    const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'build.gradle');
    let contents = await fs.promises.readFile(file, 'utf8');
    const htpDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'assets', 'ggml-hexagon');
    await fs.promises.rm(htpDir, { recursive: true, force: true });

    if (!contents.includes(`// ${MARKER}`)) {
      const packagingIndex = contents.indexOf('packagingOptions {');
      const jniIndex = packagingIndex >= 0 ? contents.indexOf('jniLibs {', packagingIndex) : -1;
      if (packagingIndex < 0 || jniIndex < 0) {
        throw new Error('Could not add release size excludes to android/app/build.gradle.');
      }

      const insertAt = jniIndex + 'jniLibs {'.length;
      const block = `\n            // ${MARKER}\n            excludes += [${EXCLUDES.map((item) => `"${item}"`).join(', ')}]`;
      contents = `${contents.slice(0, insertAt)}${block}${contents.slice(insertAt)}`;
    }

    if (!contents.includes(`// ${MARKER}: HTP assets`)) {
      contents += `\n// ${MARKER}: HTP assets\ntasks.matching { task -> task.name == 'syncRNLlamaHtpAssets' }.configureEach { task -> task.enabled = false }\n`;
    }

    await fs.promises.writeFile(file, contents);
    return cfg;
  }]);
};
