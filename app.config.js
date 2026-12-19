export default ({ config }) => {
  const versionCode = Number(process.env.KNOVELIQ_VERSION_CODE);
  return {
    ...config,
    version: process.env.KNOVELIQ_VERSION_NAME?.trim() || config.version,
    android: {
      ...config.android,
      versionCode: Number.isInteger(versionCode) && versionCode > 0 ? versionCode : config.android?.versionCode,
    },
  };
};
