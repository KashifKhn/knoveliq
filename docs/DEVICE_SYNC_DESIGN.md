# Encrypted device sync — design

Status: design only. Not implemented. Implementation is gated on two-device validation and a security review of the transport.

## Goal

Let a user move an encrypted workspace between their own Android devices without an account or a backend-owned identity, while keeping the existing Sealed-by-default privacy model. Sync is optional and off by default.

## Non-goals

- Cloud accounts, server-side storage, or analytics.
- Background or automatic sync in Sealed mode.
- Multi-user sharing or collaboration.
- Syncing downloaded model files (they are large and re-downloadable).

## Threat model

- The transport is untrusted; payloads must be end-to-end encrypted.
- A paired device may be lost or compromised; pairing must be revocable.
- The sync endpoint (if any) must not learn document text, chat content, or keys.
- Replay, tampering and rollback must be detected.
- Local-only documents and private collections must not leave the device.

## Transport options

1. **LAN, device-to-device (preferred for privacy).** One device hosts an ephemeral HTTP/TCP endpoint on the local network. The other connects directly. No third party sees traffic. Requires a native socket/server module and a network permission, and explicit user action per session.
2. **User-provided endpoint.** The user configures a server they control, analogous to the existing provider settings. The payload is still encrypted before it leaves the device and the exact bytes/destination are approved through the policy gateway.

Both transports run only in Open/Home modes after explicit approval. Sealed mode makes no sync attempt.

## Pairing and keys

- Pairing uses a short-lived one-time code plus a QR/word fingerprint shown on both devices; the user compares them.
- Each device generates an X25519 key pair. The public keys are exchanged during pairing and bound to a device label.
- A per-pair shared secret is derived from the X25519 exchange and a pairing nonce.
- The workspace sync payload is encrypted with XChaCha20-Poly1305 using a key derived from the pair secret and a per-message nonce (existing `features/backup/crypto.ts` primitives are reused).
- The workspace key never leaves the device. Decrypted content is only written into the local SQLCipher database.
- Pairing records and keys live in SecureStore. Revoking a paired device deletes its keys.

## What syncs

Sync operates on records, not files:

- Documents: name, mime, body, hash, revision, local-only flag, and revision history.
- Collections and memberships (including local-only flags).
- Chats, messages (including model, destination, restrictions, evidence and retrieved sources), scopes, pins/archives.
- Bookmarks, highlights, prompts, notes, flashcards, quiz items, personas and memories.
- Preferences that are device-independent (theme/text size stay device-local).
- Installed models and provider secrets are **not** synced.

## Consent and Sealed mode

- Sync is a privileged outbound action: it goes through the policy gateway with an exact-payload preview (destination, record counts, ciphertext size, digest).
- A single approval covers one sync envelope; changing the payload or destination invalidates it.
- Local-only documents and private collections are filtered out before the payload is built, and on the receiving device they remain local-only.
- The audit log records the sync attempt, destination, outcome and payload digest, never content.
- If Sealed mode is on, the Sync screen explains that sync requires switching to Open/Home and approving the request; nothing is sent automatically.

## Merge and conflict strategy

Every record carries a device-generated ID, `updated_at` and a content hash. Sync is last-writer-wins per record with explicit conflict surfacing:

- **Documents** are matched by stable document ID plus name/hash. A newer revision wins; the losing revision is retained in `document_revisions` so citations keep resolving.
- **Chats** merge by ID; messages are append-only by ID/time. Concurrent edits to the same message are flagged and the user chooses, rather than silently overwriting history.
- **Bookmarks/highlights/notes/cards/quiz/personas/memories** are last-writer-wins by `updated_at`; deletions are represented by tombstones so a delete is not resurrected by an older device.
- **Collection membership** is unioned; local-only remains the stricter of the two flags.
- Any record that fails validation on receive is rejected and reported, never partially applied.

## Failure and recovery

- Sync is transactional per batch; an interrupted transfer leaves the local database unchanged.
- Envelopes are versioned. A receiver rejects unknown newer versions and older messages by sequence number to prevent rollback.
- Partial results are reported per record type with counts, and the user can retry.
- A failed or interrupted sync never deletes local authoritative data.
- Process death during decrypt/apply is safe because apply happens inside a SQLite transaction.

## Validation plan (blocked until hardware is available)

1. Pair two physical Android devices; verify the fingerprint matches and revoke removes access.
2. Sync a workspace with documents, collections, chats, citations, bookmarks, study items, personas and memory; verify counts and content on both sides.
3. Re-import a changed document on one device, sync, and verify the other device shows the new revision and stale-citation warnings.
4. Attempt sync of local-only material and confirm it is excluded on both ends and in the audit log.
5. Interrupt the transfer and process-kill both devices mid-sync; verify no partial writes and a clean retry.
6. Tamper with the ciphertext and destination; verify rejection and approval invalidation.
7. Verify Sealed mode sends nothing and the UI explains how to approve a one-off sync.

## Open decisions

- LAN transport module and whether hosting a socket is acceptable on target Android versions.
- Whether to ship LAN-only sync first or require a user endpoint.
- Conflict UI for concurrent message edits.
- Whether to sync derived embeddings (likely regenerate instead).
