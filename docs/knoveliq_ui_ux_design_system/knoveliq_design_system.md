---
name: "Knoveliq — The Private Atelier"
description: "Warm obsidian and ivory personal knowledge workspace with champagne gold accents, plum depth, and editorial typography."
---

## Overview

Knoveliq embodies **The Private Atelier** — a quiet, scholarly, and deeply private study for your mind. Rather than resembling a generic tech chatbot, the interface draws from fine stationery, private libraries, and a jeweler's workshop: matte tactile surfaces, hairline 1px borders, generous breathing room, and editorial prose.

- **Personality:** Premium, calm, private, scholarly, warm, precise.
- **Signature Elements:** The faceted Champagne Gold Gem mark, always-visible privacy Mode Seal pills (`Sealed`, `Open`, `Home network`), full-width editorial AI answers paired with quiet user capsules, and first-class citation chips.
- **Target Device:** Mobile-first Android (360–390dp width), supporting both **Aurum Night** (dark mode) and **Ivory Atelier** (light mode).

## Colors

Brand anchors are **Obsidian / Ivory** (surfaces), **Champagne Gold** (primary accent), and **Plum** (depth and brand). **Strict rule:** Do not use blue, teal, cyan, or green anywhere in the palette, including success states (use gold/bronze check icons and text).

- **Gold Restraint:** Gold is reserved for one primary action per screen, active states, and key highlights. Text on gold surfaces is always Deep Bronze (`#1A1206`).
- **Light Mode Contrast:** On light surfaces, use Bronze (`#8A5C0E`) for small gold-colored text and links, as bright Gold (`#C79A3B`) lacks sufficient contrast for small text.
- **Privacy Modes:** Every mode pairs its color with an icon and label: Sealed/offline = Gold/Bronze, Open/online = Orchid/Violet, Home network = Rose/Rosewood.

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
    on-surface-muted: "#8E8699"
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
    home-network: "#C2476A"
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
    on-surface-muted: "#7D758C"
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

## Typography

A three-font editorial system hosted on Google Fonts: **Fraunces** (soft serif) for greetings, screen titles, and section headings; **Manrope** for UI controls, body copy, and chat prose; and **JetBrains Mono** for citations, file metadata, and technical labels. Chat body copy uses a generous `1.55` line-height for comfortable long-form reading.

```yaml
typography:
  display-lg:
    fontFamily: "Fraunces"
    fontSize: 32px
    fontWeight: 500
    lineHeight: 40px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Fraunces"
    fontSize: 22px
    fontWeight: 500
    lineHeight: 28px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Fraunces"
    fontSize: 18px
    fontWeight: 500
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Manrope"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 25px
    letterSpacing: 0px
  body-md:
    fontFamily: "Manrope"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Manrope"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Manrope"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Manrope"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "JetBrains Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first fluid layout with `20px` horizontal screen padding (`page`) and an `8px` base spacing rhythm (`4px` half-step for micro-adjustments). Interactive tap targets must be at least `48px` (`min-h-12`) to ensure effortless one-handed mobile use.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  page: 20px
  xl: 24px
  2xl: 32px
  section: 40px
```

## Elevation & Depth

Depth is achieved through tonal surface layering and crisp `1px` hairline borders (`outline`) rather than heavy drop shadows, creating a tactile, jewelry-box feel.

- **Dark Mode ("Aurum Night"):** Steps outward from Obsidian (`#0D0A12`) to Ink Plum cards (`#15111C`), Velvet inputs/chips (`#1D1826`), and Amethyst Night sheets (`#262033`), accented by a subtle `35%` Royal Plum (`#3A2352`) radial hero glow behind greetings.
- **Light Mode ("Ivory Atelier"):** Steps from warm Ivory (`#FAF6EF`) to crisp Paper cards (`#FFFFFF`), Linen inputs/chips (`#F3EDE2`), and Cream sheets (`#FFFDF9`), with a gentle Champagne Mist (`#F6EBD2`) hero wash.
- **Glass Blur:** Subtle `backdrop-blur` is permitted **only** on the floating bottom navigation bar and modal bottom sheets.

## Shapes

Generous, soft corner radii reinforce the calm, stationery-inspired character: cards use `20px`, bottom sheets use `28px` on top corners, inputs use `18px`, primary buttons use `16px` (or `full` for pills), and citation/filter chips use `12px`.

```yaml
rounded:
  sm: 8px
  chip: 12px
  button: 16px
  input: 18px
  card: 20px
  sheet: 28px
  full: 9999px
```

## Motion & Micro-interaction

Motion is unhurried, quiet, and respectful of `prefers-reduced-motion`. Interactive feedback resolves crisply, bottom sheets rise with a gentle spring deceleration, and the faceted Gem pulses softly with a slow gold shimmer while the AI is thinking.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  sheet-enter:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0.9, 0.2, 1)
  sheet-exit:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
  gem-pulse:
    duration: 2400ms
    delay: 0ms
    timingFunction: ease-in-out
```

## Voice & Content Strategy

- **Tone of voice:** Calm, direct, scholarly, and reassuring. Never boastful or buzzword-heavy.
- **Capitalisation:** Sentence case for greetings, buttons, labels, and navigation items (`Good evening`, `Chat with a document`, `Ask anything about your knowledge`).
- **Terminology:** Use `Sealed` (not "Offline mode"), `Open` (not "Cloud mode"), `Home network` (not "LAN"), `Library` (not "Knowledge base"), and `Collections` (not "Folders").
- **Privacy clarity:** Mode pills always combine an icon, label, and semantic color so privacy state is unmistakable at a glance.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`

## Do's and Don'ts

- **Do** use thin `1px` hairline borders (`border-light-outline dark:border-dark-outline`) on cards, inputs, and chips.
- **Do** use the Aurum diagonal gradient (`#E8C987` → `#C79A3B` → `#8A5C0E`) on primary gold buttons and the faceted Gem mark, with Deep Bronze (`#1A1206`) text.
- **Don't** use blue, teal, cyan, or green anywhere — not even for success checkmarks or status dots.
- **Don't** wrap AI replies in chat bubbles; render them as full-width editorial prose with citation chips below.
- **Don't** use `backdrop-blur` on cards or standard containers; reserve it strictly for the bottom navigation bar and bottom sheets.
