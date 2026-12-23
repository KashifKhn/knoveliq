# Provider validation evidence

Date: 2026-12-16. Artifact: release-like Android build installed on `emulator-5554` (x86_64, API 34). This records controlled-endpoint evidence, not a physical-device or network-capture certification.

## Formats exercised

| Format | Endpoint | Auth headers | Test result | Streaming result |
|---|---|---|---|---|
| OpenAI-compatible | `/v1/chat/completions` | `Authorization: Bearer <key>` | HTTP 200 | Streamed `pong`; UI showed the provider answer |
| Anthropic Messages | `/v1/messages` | `x-api-key`, `anthropic-version: 2023-06-01` | HTTP 200 | Streamed `pong`; UI showed the provider answer |

The mock endpoint recorded the exact request path, auth header presence, stream flag and model. The app's consent card showed the matching provider, model, format and resolved endpoint before sending.

## Real gateway check

- An OpenAI-compatible gateway reachable from the emulator at the host loopback address was configured as a Home provider.
- The in-app connection test returned HTTP 200 and the message “Endpoint reachable with OpenAI-compatible”.
- A general chat request was approved and streamed a real model answer; the UI showed the actual model name.
- The temporary provider was removed afterward. The supplied key was not written to a repository file, and the local audit log was cleared after the test.

## Policy checks

- Sealed mode blocks provider traffic (`npm run android:smoke` checks the sealed Home state; no provider send was attempted).
- Approval is bound to mode, provider configuration and payload digest; changing the provider/mode invalidates the request.
- Local-only evidence is filtered before remote preview.
- Home LAN endpoints require HTTPS; HTTP is scoped to `localhost`, `10.0.2.2` and `.local` for development.

## Not covered

- Physical-device network capture and provider TLS inspection.
- Provider-side retention behavior.
- Large-context, rate-limit and long-stream robustness beyond the controlled checks.
- Answer entailment on a labelled generation corpus.

These remain release-owner validation items; this document is evidence, not a public-release approval.
