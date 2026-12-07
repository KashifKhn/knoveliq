---
name: "Knoveliq — The Private Atelier"
description: "Warm obsidian and ivory personal knowledge workspace with champagne gold accents, plum depth, and editorial typography."
---

# Design system and UX

**Selected visual direction:** The Private Atelier. The supplied Stitch PNG exports are the primary visual reference for layout, typography, spacing, component hierarchy and both themes. Consult the Stitch HTML as a secondary reference, including screens with no PNG. Keep both sets of exports read-only; implement UI, behavior and accessibility changes in the native app.

## Identity

Quiet, scholarly, premium, warm, private and precise. Inspired by personal libraries, fine stationery and a jeweler's atelier, not generic AI chat. Signature faceted Champagne Gold Gem used for logo, AI identity and processing state. Use original brand assets; avoid substituting generic robot, brain or sparkling icons. Wordmark in Fraunces. Tagline: Your knowledge. Your device. Your choice.

Full-width editorial AI answers, quiet right-aligned user capsules, first-class citation chips and visible privacy seals. Restrained gold for key actions, active controls and signature highlights. No blue, teal, cyan or green (including success). Use icons and words, never color alone. Avoid decorative charts, excessive cards, neon and heavy shadows.

## Semantic theme tokens

The selected values below are from the approved design. Implement semantic roles, not raw hex values spread across components. Verify accessibility before release; where a token fails contrast, use an accessible role-specific alternative while retaining the overall palette.

```yaml
colors:
  aurum-light: "#E8C987"
  aurum-mid: "#C79A3B"
  aurum-dark: "#8A5C0E"
  on-gold: "#1A1206"
  light:
    surface: "#FAF6EF"
    on-surface: "#1B1524"
    surface-container-low: "#FFFFFF"
    surface-container: "#F3EDE2"
    surface-container-high: "#FFFDF9"
    on-surface-variant: "#5E5669"
    on-surface-muted: "#70677B"
    outline: "#E6DDCE"
    primary: "#C79A3B"
    on-primary: "#1A1206"
    primary-container: "#F6EBD2"
    on-primary-container: "#8A5C0E"
    accent-text: "#8A5C0E"
    brand-depth: "#3B2252"
    on-brand-depth: "#FAF6EF"
    sealed: "#8A5C0E"
    open: "#6B4BC4"
    home-network: "#A63759"
    warning: "#AD5C0E"
    error: "#B3283B"
    success: "#8A5C0E"
  dark:
    surface: "#0D0A12"
    on-surface: "#F4EFE7"
    surface-container-low: "#15111C"
    surface-container: "#1D1826"
    surface-container-high: "#262033"
    on-surface-variant: "#B3ACBF"
    on-surface-muted: "#A098AC"
    outline: "#2E2740"
    primary: "#D8B36A"
    on-primary: "#1A1206"
    primary-highlight: "#E8C987"
    primary-container: "#2B2315"
    on-primary-container: "#D8B36A"
    accent-text: "#D8B36A"
    brand-depth: "#3A2352"
    on-brand-depth: "#F4EFE7"
    sealed: "#D8B36A"
    open: "#B79CF0"
    home-network: "#E58FA5"
    warning: "#F2A65A"
    error: "#E2606B"
    success: "#D8B36A"
```

**Aurum Night:** obsidian base → Ink Plum cards → Velvet inputs → Amethyst Night sheets. Optional faint Royal Plum hero glow (about 35% opacity, no cyan). **Ivory Atelier:** warm ivory base → paper cards → linen controls → cream sheets; optional Champagne Mist hero wash. Keep the E8C987 → C79A3B → 8A5C0E gradient for the gem. Match the PNG's gold treatment on labeled controls where text contrast passes across the label area; otherwise use lighter gold stops or the solid theme primary. The revised light muted text reaches 4.98:1 on ivory and 4.60:1 on linen at full opacity. Light accent text uses bronze, not bright gold. Add accessible semantic control and focus roles instead of relying on low-contrast decorative hairlines. Blur only on floating navigation and sheets, with solid fallback on low-end devices.

## Typography, shape and motion

Bundle font files locally with license notices; offline UI must not request Google Fonts. Fraunces for display/section headings, Manrope for body/UI and long answers, JetBrains Mono for citations, code and technical metadata. Use scalable platform units, not fixed image text.

| Role | Font | Size / line height | Weight | Tracking |
|---|---|---|---|---|
| display-lg | Fraunces | 32 / 40 | 500 | -0.5 |
| headline-lg | Fraunces | 22 / 28 | 500 | -0.2 |
| title-md | Fraunces | 18 / 24 | 500 | 0 |
| body-lg | Manrope | 16 / 25 | 400 | 0 |
| body-md | Manrope | 14 / 20 | 400 | 0 |
| label-lg | Manrope | 14 / 20 | 600 | 0.1 |
| label-md | Manrope | 13 / 18 | 500 | 0.1 |
| label-sm | Manrope | 11 / 14 | 500 | 0.2 |
| mono-sm | JetBrains Mono | 12 / 16 | 500 | 0 |

Layout: mobile-first 360–390dp reference width, fluid wider screens, 20dp screen side padding, 4/8/12/16/20/24/32/40 spacing scale. Minimum 48dp interactive hit area (may exceed visual icon). Radii: small 8, chip 12, button 16, input 18, card 20, sheet top 28, pill full. Hairline borders at appropriate device pixel density; tonal depth instead of heavy shadows. Thin rounded line icons (about 1.5 stroke), gem only filled decorative mark. Respect safe areas, keyboard insets, system font scaling and screen readers.

Motion: state 120ms ease-out, sheet enter 280ms cubic-bezier(0.2,0.9,0.2,1), exit 180ms cubic-bezier(0.3,0,1,1), gem pulse 2400ms ease-in-out. Reduced motion disables decorative pulse/shimmer; stream text in batches, no per-character animation that harms accessibility or performance. Loading communicates actual state; no false progress.

## Navigation and components

Four tabs: **Home, Chats, Library, Models**. Settings accessible from Home gear. New chat on Home and Chats. Voice in composer/Home; not an extra persistent tab. Each tab retains state and scroll; modal sheets have clear dismiss/back and accessible focus. Deep links/citations open source viewer and preserve navigation back to conversation.

Core reusable React Native components: AppShell, TabBar, ScreenHeader, GemMark, ModeSeal, Button (primary/secondary/destructive/icon), TextField/SearchField, Card, StatusChip, CitationChip, DocumentRow, CollectionCard, ModelCard, ProgressRow, BottomSheet, Dialog, EmptyState, ErrorState, ChatComposer, EditorialAnswer, UserCapsule. Use typed theme and consistent variants; HTML stickers in Stitch are references only, not RN code.

Mode labels: **Sealed · Offline** (gold/bronze shield), **Open · Cloud AI** (orchid/violet cloud), **Home network · Private server** (rose network). Clearly state destination and model independently of mode; do not imply private server never receives data. Do not confuse readiness with privacy. Success uses gold check + label; warning apricot/amber brown; error crimson/garnet. Sentence case, calm, direct language. Use Library, Collections, not technical RAG jargon in primary UI.

## Screen inventory and feature ownership

Each core route, sheet and meaningful state supports both themes, dynamic text and Android/iOS safe areas. Match the Stitch PNG's visual intent when a reference exists. Use this document and PRODUCT for behavior, feature availability, and app copy when an artboard's sample data or controls differ from the requirements. Use text PDF, TXT or Markdown for launch examples; load provider and model names from real app configuration. The inventory below lists design needs, not separate mandatory routes or unconditional MVP commitments.

| Area | Launch screens / sheets | Deferred or conditional variants |
|---|---|---|
| Onboarding | Splash, welcome/privacy explanation, compatibility check, recommended model, download/progress, skip/search-only, optional import, setup complete | More elaborate introduction slides, optional provider walkthrough |
| Home | Greeting, mode seal, ask/new chat, chat with document, search, recent chats, collections, readiness/storage strip, settings | Summarize/study actions only when available |
| Chats | History, new/empty, general chat, document chat, scope picker, grounding switch, model switch, chat actions, temporary chat | Pin/archive/filter/search, export variants, comparison, branching |
| Citation/privacy | Source preview and original viewer deep link, mode selector, online payload consent, blocked local-only warning | Rich audit explorer |
| Library | Overview, collection detail/create/edit, all documents, import/review/duplicate status, indexing queue, file metadata/delete/reindex, original PDF/text viewer, search results | Camera scan/OCR review if validated; more file readers, highlights/bookmarks |
| Models | Installed/discover/providers tabs, model details, download manager, compatibility, default selection, provider add/edit/test, resource status | Private server if validated, advanced parameters, device benchmark screen |
| Settings | Main settings, privacy center, local-only management, theme/system, storage, export/delete, accessibility, about/licenses/help | App lock/authentication, encrypted backup/restore, audit history, memory editor |
| Voice/study | Push-to-talk/transcript/read-aloud if validated | Live voice, voice assets, summary/notes, flashcards, quizzes, prompts/personas, memory, knowledge graph, sync |

### Key interaction specifications

- Home: visible New chat/general AI; no requirement to attach a document. Greeting, Gem, mode seal, ask field, quiet action cards, recent sessions, collections, model and storage status. Hide unimplemented study actions rather than showing broken routes.
- Chat: top title, mode, actual selected model, context chips, Documents only/mixed selector. Full-width AI prose (Manrope), modest serif headings, source chips with page/locator, copy/regenerate actions, actual response model. Quiet user capsule. Composer attach/mic/send; stop during generation. Partial/error/unsupported evidence labels. No fake AI citation for general chat.
- Source preview: title, exact cited excerpt, page/section, highlight, original document action and close. Viewer supports page navigation, find, text extraction where supported, original layout and stale/missing source state. Do not substitute extracted text while calling it original PDF.
- Mode and consent: explain each execution destination. Sealed means the app makes no network requests during Sealed operation; Home network means approved data leaves the phone for the user's server. A passage toggle controls what appears in the proposed payload; it never authorizes sending. Show the actual provider and endpoint, with expandable inspection of the exact question, passages, history and other outbound fields, plus a retention notice. Offer **Send this request** and **Keep offline**. No chat-wide “Don't ask again.” Request approval again if the payload or destination changes. Filter local-only material before preview; consent cannot override the filter.
- Library: import and keyword search work with neither model type installed. Label the keyword-only state and keep it usable while semantic indexing is unavailable or running. Collection cards/list, document counts, local-only lock and actual indexing status. Import files through picker/share; review destination, duplicates and supported formats. Distinguish remove from collection vs delete everywhere. Show retry, cancel and processing progress. Only ready content available to retrieval; clearly indicate partial availability.
- Models: display real model source, size, license, compatibility, actual measured speed if available; label estimates. Separate downloaded/loaded/active states. Downloads pause/resume/cancel if supported, verify before ready. Provider forms mask keys, validate endpoint, explicit network test. Resource UI shows activity, memory warning and available actions, not fabricated precision.
- Settings: theme System/Aurum Night/Ivory Atelier, text size, storage categories, default mode, local-only settings, export and delete-all. Confirm destructive actions, explain scope and remote retention. Lock and backup only when implemented. Offline assets and licenses accessible.
- Voice: push-to-talk/transcript, permission explanation, cancel, replay and read-aloud, visible local/remote status. No offline label unless speech and generation actually use verified offline paths. Future live voice uses the same policy and resource controls.

## Required states and accessibility

Design empty chats/library/search, no model, download verifying/failure, unsupported device, low memory/storage, thermal pause, indexing queued/paused/failed, unreadable PDF/OCR error, network unavailable, invalid API key/rate limit, canceled generation, no supporting evidence, private source blocked, permissions denied, destructive confirmations and locked app (when shipped). Each state explains cause, data safety and next action. Preserve drafts and prior results when feasible. Never invent progress or switch online silently.

Check WCAG AA targets (4.5:1 ordinary text, 3:1 large text and applicable control indicators); test muted labels, gold button text, rose mode text and control/focus indicators on actual surfaces. Support TalkBack/VoiceOver, predictable focus, reduced motion, keyboard handling, larger text and non-color status. Test 360dp and larger screens in both themes. Actual contrast, tap targets and rendering must be verified in the implementation, not assumed from screenshots.
