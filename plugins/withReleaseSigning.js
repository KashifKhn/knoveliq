const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const ENV = {
  storeFile: 'KNOVELIQ_RELEASE_STORE_FILE',
  storePassword: 'KNOVELIQ_RELEASE_STORE_PASSWORD',
  keyAlias: 'KNOVELIQ_RELEASE_KEY_ALIAS',
  keyPassword: 'KNOVELIQ_RELEASE_KEY_PASSWORD',
};

module.exports = function withReleaseSigning(config) {
  return withDangerousMod(config, ['android', async (cfg) => {
    const configured = Object.values(ENV).every((name) => Boolean(process.env[name]));
    if (!configured) return cfg;

    const file = path.join(cfg.modRequest.platformProjectRoot, 'app', 'build.gradle');
    let contents = await fs.promises.readFile(file, 'utf8');
    if (contents.includes('signingConfigs.release')) return cfg;

    const release = `
        release {
            storeFile file(System.getenv("${ENV.storeFile}"))
            storePassword System.getenv("${ENV.storePassword}")
            keyAlias System.getenv("${ENV.keyAlias}")
            keyPassword System.getenv("${ENV.keyPassword}")
        }`;

    contents = contents.replace('signingConfigs {', `signingConfigs {${release}`);
    contents = contents.replace(
      '            signingConfig signingConfigs.debug\n            def enableShrinkResources',
      '            signingConfig signingConfigs.release\n            def enableShrinkResources',
    );
    if (!contents.includes('signingConfigs.release')) throw new Error('Release signing was not configured.');
    await fs.promises.writeFile(file, contents);
    return cfg;
  }]);
};
