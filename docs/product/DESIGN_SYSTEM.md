# Design System — Tavlo

**Related**: [SCREEN_SPECIFICATIONS](./SCREEN_SPECIFICATIONS.md) · [ACCESSIBILITY_AND_RESPONSIVE](./ACCESSIBILITY_AND_RESPONSIVE.md) · [PRODUCT_BRIEF](./PRODUCT_BRIEF.md) · [OPEN_QUESTIONS](../decisions/OPEN_QUESTIONS.md)

---

## 1. Visual Reference & Aesthetic Direction

### Confirmed Direction (Approved)
Tavlo translates **Japanese-inspired editorial craft** into a modern, English-first personal productivity application:
- **Source Inspiration**: Visual reference study of GoShuin (`https://aestudio.studio/goshuin/en`) — specifically its warm ivory/washi paper ground, deep indigo/slate textile bands, muted vermilion and antique gold accents, fine `1px` hairline structural rules, tracked-out uppercase sans-serif eyebrows, high-contrast editorial serif display typography, and calm whitespace.
- **Strict Originality**: Do **not** copy GoShuin's brand name, logo, torii/shrine illustrations, wording, Japanese vertical stamps, or exact page composition.
- **Language**: English-first UI; no Japanese-language localization is required.
- **Dual-Surface Restraint**:
  - **Marketing Site (`/`)**: Expressive editorial layout with subtle paper grain, hairline framing, and restrained Japanese-inspired geometric/textile motifs (e.g., *seigaiha* wave or *asanoha* hairline geometry).
  - **Workspace (`/app/*`)**: Calm, low-glare, high-legibility environment. **Do not** apply decorative paper grain or textile patterns to the editor writing canvas, sidebars, or dense text surfaces.

---

## 2. Color Palette (Proposed Tokens)

> **Status**: Color direction (warm ivory, ink charcoal, deep indigo/navy, muted vermilion, antique gold) is **Confirmed**. Exact HEX values below are **Proposed** and ready for Phase 01 CSS token implementation.

### Light Mode (Default MVP Theme — Proposed HEX Values)
| Token | Proposed HEX | Role & Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#FAF7F2` | Warm ivory / washi primary background (marketing & editor canvas) |
| `--bg-cream` | `#F7F4EC` | Soft cream secondary editorial section background |
| `--bg-surface` | `#F3EFE6` | Sidebar, context panel, subtle cards |
| `--bg-elevated` | `#FFFFFF` | Modals, popovers, command palette |
| `--bg-indigo-band` | `#253B48` | Muted navy/slate textile accent band (marketing hero/feature cards only) |
| `--border-hairline` | `#E4DDD0` | Fine `1px` structural rules, editorial dividers, card borders |
| `--border-strong` | `#C8BFA8` | Input borders, active outlines |
| `--text-primary` | `#1C1B19` | Ink charcoal primary body & serif headings |
| `--text-secondary` | `#57534E` | Metadata, eyebrows, breadcrumbs, secondary labels |
| `--text-muted` | `#8A8378` | Placeholders, timestamps, disabled labels |
| `--accent-indigo` | `#223A5E` | Deep indigo: primary buttons, active nav, `internalLink` pills, center graph node |
| `--accent-indigo-hover` | `#192B47` | Primary button hover |
| `--accent-vermilion` | `#B84A39` | Muted vermilion: destructive actions, error states, seal/accent markers |
| `--accent-vermilion-soft` | `#D15A3E` | Expressive vermilion for marketing illustrations/accents |
| `--accent-gold` | `#B08D57` | Antique gold: unsaved indicator, subtle badges, geometric linework |
| `--accent-gold-soft` | `#C4A468` | Light antique gold for decorative hairline motifs |
| `--tint-indigo` | `#EBF0F5` | Selected tree item, internal link pill background |
| `--tint-vermilion` | `#F9ECEA` | Error banner background |
| `--tint-gold` | `#F7F1E5` | Search snippet highlight / callout tint |

> **Contrast Guarantee**: All text/background pairings must meet WCAG 2.1 AA (`>= 4.5:1` for normal text, `>= 3:1` for large text/UI icons). `#1C1B19` and `#223A5E` on `#FAF7F2` exceed `10:1`. On `--bg-indigo-band` (`#253B48`), use `#FAF7F2` text (`> 9:1`).

---

## 3. Typography (Proposed Stacks & Scale)

> **Status**: Pairing an editorial serif display face with a clean sans-serif UI face is **Confirmed**. Specific font families and sizes below are **Proposed**.

| Role | Proposed Font Stack | Size / Line-Height | Tracking & Case | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Marketing Display** | `'Newsreader', 'Instrument Serif', Georgia, serif` | `3rem–4rem` / `1.08` | `-0.02em` | Marketing hero headline |
| **Page Title (H1)** | `'Newsreader', 'Instrument Serif', Georgia, serif` | `2rem–2.25rem` / `1.2` | `-0.015em` | Workspace page title |
| **Editorial Eyebrow** | `'Inter', -apple-system, BlinkMacSystemFont, sans-serif` | `0.6875rem–0.75rem` / `1.4` | `+0.1em`, `uppercase` | Section labels (`WRITING / WORKSPACE`), metadata headers |
| **UI & Body Sans** | `'Inter', -apple-system, BlinkMacSystemFont, sans-serif` | `0.9375rem–1rem` / `1.6` | `0em` | Editor body, sidebar tree, buttons, forms |
| **Monospace** | `'JetBrains Mono', ui-monospace, monospace` | `0.875rem` / `1.5` | `0em` | Code blocks, inline code, `Cmd+K` hints |

- **Editorial Measure**: Editor reading/writing column constrained to `65ch–72ch` (`~720px–740px`) with generous surrounding whitespace.

---

## 4. Fine Borders, Textures & Geometric Patterns

### Structural Hairlines
- Use `1px solid var(--border-hairline)` (`#E4DDD0`) to frame editorial sections, top/bottom metadata bars, and link underlines (e.g., `Explore the workspace →` with a subtle bottom hairline rule that darkens on hover).
- Avoid heavy drop shadows; rely on surface contrast (`#FAF7F2` vs `#F3EFE6` vs `#FFFFFF`) and `1px` hairlines.

### Paper Grain & Japanese-Inspired Patterns (Marketing & Accents Only)
- **Paper Texture**: Ultra-subtle SVG/CSS noise grain (`opacity <= 0.03`) permitted on the Marketing page background and feature cards. **Forbidden** on the workspace TipTap editor surface.
- **Geometric Patterns**: Restrained line-art motifs (*seigaiha* arcs, fine grid weave, or *asanoha* dividers) in `--accent-gold-soft` (`#C4A468`) at low opacity (`0.12–0.22`) on `--bg-indigo-band` (`#253B48`) or section dividers.

---

## 5. Component Styling Rules (Proposed)
- **Primary Button**: `--accent-indigo` (`#223A5E`) fill, `#FAF7F2` text, `6px` radius, `0.875rem` medium sans-serif.
- **Editorial Text Link**: `--text-primary` with trailing arrow (`→` or `↗`) and `1px` bottom rule (`--border-strong`), transitioning to `--accent-indigo` on hover.
- **Internal Link Pill (`[[Page]]`)**: `--tint-indigo` (`#EBF0F5`) background, `--accent-indigo` text, `4px` radius, subtle `1px` border; deleted targets render muted with `--text-muted` and `(In Trash)` suffix.
- **Tag Chip**: `--bg-surface` (`#F3EFE6`), `1px solid var(--border-hairline)`, `--text-secondary` text, `9999px` pill radius.

---

## 6. Motion & Transition Guidelines
- **Subtle & Purposeful**: `150ms–200ms`, `cubic-bezier(0.22, 1, 0.36, 1)` for sidebar drawers, popovers, and modal entrances.
- **Instantaneous Editing**: Zero animation delay on keystrokes, `[[` autocomplete filtering, or tree selection.
- **Motion Control**: Honor `@media (prefers-reduced-motion: reduce)` globally, and include a subtle `Pause motion` toggle on animated marketing sections (inspired by the visual reference).
