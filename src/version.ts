import Constants from 'expo-constants';

export const APP_VERSION = Constants.expoConfig?.version ?? '0.1.0';

export const APP_VERSION_LABEL = `v${APP_VERSION} · Android`;
