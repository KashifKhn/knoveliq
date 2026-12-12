export const LOCAL_ONLY_PILOT = true;
export const PROVIDER_REQUESTS_ENABLED = !LOCAL_ONLY_PILOT;
export const VAULT_CREATION_FROZEN = LOCAL_ONLY_PILOT;
export const VAULT_SWITCHING_FROZEN = LOCAL_ONLY_PILOT;
export const VAULT_DELETION_FROZEN = LOCAL_ONLY_PILOT;
export const BACKUP_RESTORE_ENABLED = !LOCAL_ONLY_PILOT;
export const MODEL_DOWNLOADS_ALLOWED = true;

export const PILOT_NOTICE = 'Local-only pilot: remote providers, Home mode, vault switching and in-place restore are disabled. Explicit model downloads use the network.';
