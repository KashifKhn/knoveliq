# Play data safety and store review draft

This is a working draft for the Play Console data-safety form and internal privacy review. It must be checked against the shipped build and approved by the release/privacy owner before submission; it is not a legal opinion.

## What the app does

- Knoveliq runs without an account, backend, analytics, advertising SDK or default telemetry.
- Documents, extracted text, chunks, embeddings, chats, notes, study items, settings and the local outbound audit log are stored in an encrypted SQLCipher workspace on the device.
- Provider API keys are stored in the platform secure store, not in the database.
- The app can send a remote request only after the user explicitly configures a provider, switches to Open or Home network mode, reviews the exact payload and approves that request. Local-only documents and collections are excluded before preview.

## Data-safety mapping draft

| Play question | Draft answer / evidence |
|---|---|
| Does the app collect or share required user data? | The developer does not collect account data, analytics, advertising identifiers, contacts, location or telemetry. User content remains local unless the user sends an approved request to a provider they chose. |
| Data types collected by the developer | None. There is no developer-operated server or account system. |
| User content sent to third parties | Optional and user-initiated. The exact payload, destination and provider are shown before sending. The provider's retention policy is outside the app's control and is disclosed in the consent card. |
| Data encrypted in transit | Remote endpoints use HTTPS; Home HTTP is limited to `localhost`, `10.0.2.2` and `.local` for development. Cloud mode requires HTTPS. |
| Data encrypted at rest | Workspace data and originals use SQLCipher. Provider keys use platform secure storage. |
| Data deletion | Settings → Delete all data removes the workspace databases, keys, indexes, cached originals and downloaded models. Remote copies at a provider cannot be deleted by the app. |
| Account deletion | Not applicable; there is no account. |
| Ads or analytics | None. There are no advertising or behavioral analytics SDKs. |
| Optional permissions | Camera for OCR; notifications for local reminders; Internet for explicit model downloads and approved provider requests. Audio recording is blocked; files are imported through the picker/share sheet. |
| AI-generated content | Answers are generated locally or by a user-approved provider. Users can inspect retrieved sources and the exact outbound payload; the UI does not claim verified answer entailment. |
| Children / families | The app is not designed for children. The release owner must confirm the target audience and content rating. |

## Review checklist

- [ ] Privacy policy text matches the shipped build and Play disclosure.
- [ ] Data-safety form reviewed with current Play definitions for user-initiated third-party transfers.
- [ ] Provider consent copy names the destination, model and retention limitation.
- [ ] Home HTTPS policy and development-only HTTP exception are explained.
- [ ] Delete-all behavior verified on the release artifact and restart.
- [ ] Camera, notification and Internet permission declarations reviewed.
- [ ] No analytics/ads/crash SDK added without an explicit privacy review.
- [ ] Content rating and target-audience answers reviewed by the owner.
- [ ] Store listing does not claim unmeasured device performance or answer quality.
- [ ] Third-party notices and model licenses reviewed in `THIRD_PARTY_NOTICES.md`.

## Evidence and limitations

- Provider behavior is validated in `PROVIDER_VALIDATION.md`.
- Physical-device validation is intentionally excluded from the current cycle; the release owner must record it before treating the build as store-validated.
- This draft does not certify legal compliance, Play approval or a security guarantee.
