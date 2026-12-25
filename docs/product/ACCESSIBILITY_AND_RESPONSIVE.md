# Accessibility & Responsive Specification — Tavlo

**Related**: [DESIGN_SYSTEM](./DESIGN_SYSTEM.md) · [SCREEN_SPECIFICATIONS](./SCREEN_SPECIFICATIONS.md) · [TESTING_STRATEGY](../engineering/TESTING_STRATEGY.md)

---

## 1. Accessibility Target (WCAG 2.1 Level AA)
- **Color Contrast**: `>= 4.5:1` for body text, eyebrows, and labels; `>= 3:1` for large headings, icons, hairline input borders (`#C8BFA8` on `#FAF7F2`), and focus rings.
- **Texture & Legibility Guardrail**: Never place body copy or editor text over noisy paper textures or geometric patterns. Decorative patterns on the Marketing site must stay behind low-opacity overlays or in non-text illustration panels.
- **Keyboard Navigation**:
  - Every interactive element reachable via `Tab` / `Shift+Tab` with a visible `2px` Deep Indigo (`#223A5E`) focus ring (`focus-visible`).
  - `Cmd/Ctrl+K` opens Command Palette; `Esc` closes modals/popovers and returns focus to the triggering element.
  - Sidebar tree supports arrow-key navigation (`Up`/`Down` to move, `Right`/`Left` to expand/collapse, `Enter` to open).
- **Semantic Landmarks & ARIA**:
  - `<nav aria-label="Workspace navigation">`, `<main>`, `<aside aria-label="Page context">`.
  - Live region (`aria-live="polite"`) for autosave status updates (`Saved`, `Save failed`).
  - Dialogs use `role="dialog"`, `aria-modal="true"`, and focus trapping.
- **Graph Accessibility**:
  - Because canvas/SVG graphs are difficult for screen readers, the Local Graph view **must** include a synchronized accessible **Connections List** (grouped by Outgoing Links, Incoming Backlinks, and 2-hop Neighbors) reachable by keyboard.
- **Motion Control**:
  - Honor `prefers-reduced-motion: reduce` across all transitions and graph layouts.
  - Provide a visible `Pause motion` control on any animated marketing section (as seen in the visual reference).

---

## 2. Responsive Breakpoints (Tailwind Defaults)

| Breakpoint | Width | Marketing Layout | Workspace Layout Behavior |
| :--- | :--- | :--- | :--- |
| **Mobile** (`< 768px`) | `< 768px` | Split hero stacks vertically (editorial copy above accent visual); `16px` horizontal padding. | Sidebar and Context Panel become slide-over drawers; top bar shows drawer toggles and breadcrumbs. |
| **Tablet** (`768px – 1023px`) | `768px–1023px` | 2-column feature grid; balanced editorial margins. | Left sidebar collapsible overlay; Context Panel opens as a right drawer. |
| **Desktop** (`>= 1024px`) | `>= 1024px` | Asymmetric split hero + structured hairline grid. | 3-zone layout: Sidebar (`260px`) + Fluid Editor (`max-w-[740px]` centered) + Optional Context Panel (`340px`). |

- **Touch Targets**: Minimum `40px x 40px` hit area on mobile/tablet interactive buttons.
- **No Horizontal Overflow**: All tables, code blocks, and graph containers scroll internally without breaking viewport width.
