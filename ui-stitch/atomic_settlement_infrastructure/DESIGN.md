---
name: Atomic Settlement Infrastructure
colors:
  surface: '#f3fbf9'
  surface-dim: '#d4dcda'
  surface-bright: '#f3fbf9'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#edf5f3'
  surface-container: '#e8f0ed'
  surface-container-high: '#e2eae8'
  surface-container-highest: '#dce4e2'
  on-surface: '#151d1c'
  on-surface-variant: '#44474d'
  inverse-surface: '#2a3231'
  inverse-on-surface: '#eaf2f0'
  outline: '#74777e'
  outline-variant: '#c4c6ce'
  surface-tint: '#4d5f7b'
  primary: '#001126'
  on-primary: '#ffffff'
  primary-container: '#12263f'
  on-primary-container: '#7b8eac'
  inverse-primary: '#b4c8e8'
  secondary: '#006876'
  on-secondary: '#ffffff'
  secondary-container: '#98edfd'
  on-secondary-container: '#006d7b'
  tertiary: '#1b0d00'
  on-tertiary: '#ffffff'
  tertiary-container: '#382000'
  on-tertiary-container: '#c17e15'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d4e3ff'
  primary-fixed-dim: '#b4c8e8'
  on-primary-fixed: '#061c35'
  on-primary-fixed-variant: '#354862'
  secondary-fixed: '#9fefff'
  secondary-fixed-dim: '#7ed3e4'
  on-secondary-fixed: '#001f24'
  on-secondary-fixed-variant: '#004e59'
  tertiary-fixed: '#ffddb7'
  tertiary-fixed-dim: '#ffb95d'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#f3fbf9'
  on-background: '#151d1c'
  surface-variant: '#dce4e2'
typography:
  headline-xl:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Space Grotesk
    fontSize: 26px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 30px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 20px
    fontWeight: '500'
    lineHeight: 26px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 22px
    letterSpacing: 0em
  amount-lg:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  amount-md:
    fontFamily: Space Grotesk
    fontSize: 18px
    fontWeight: '500'
    lineHeight: 24px
    letterSpacing: 0em
  amount-sm:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 18px
    letterSpacing: 0em
  body-lg:
    fontFamily: Atkinson Hyperlegible Next
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Atkinson Hyperlegible Next
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Atkinson Hyperlegible Next
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-md:
    fontFamily: Atkinson Hyperlegible Next
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 16px
  label-sm:
    fontFamily: Atkinson Hyperlegible Next
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-md: 1.25rem
  gutter-lg: 1.5rem
  margin: 1rem
  margin-md: 1.5rem
  margin-lg: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.25rem
---

## Brand & Style

This design system establishes an institutional, sovereign-grade aesthetic for real-time bilateral payment-versus-payment (PvP) cross-border settlements between Indian Rupee (INR) and Singapore Dollar (SGD). It conveys mathematical certainty, non-repudiation, and operational calm for central bank operators, clearinghouse liquidity managers, and tier-one treasury desks.

The aesthetic fuses Swiss modernist operational rigor with high-density financial ergonomics:
- **Style definition:** Modernist flat operational. Depth is communicated strictly via surface juxtaposition, tinted border delineation, and pattern texture—never through gratuitous decoration or skeuomorphic illusion.
- **Visual anchors:** The platform centers on the twin-lane settlement rail—a synchronized linear construct sharing a unified cryptographic commit vertical—and the overlap lens motif, which visualizes mutual agreement through the optical intersection of currency geometries.
- **Restraint parameters:** The interface strictly rejects decorative gradients, generic KPI stat grids, oversized consumer-grade hero counters, arbitrary pill tags, all-caps micro-text, and celebratory emoji or illustrations. Every pixel renders determinism and balance sheet finality.

## Colors

The palette balances clinical legibility with semantic clarity, using structured chromatic assignments to differentiate currency legs and execution states.

### Core Canvas & Structure
- **Canvas background:** `#F3F5F4` (chalk) provides a warm, low-glare foundation that reduces optical fatigue during prolonged market shifts.
- **Panel surface:** `#FFFFFF` (pure white) delivers crisp surface separation against the chalk substrate.
- **Structural borders:** `#D3DBD9` provides 1px crisp separation between adjacent modules and ledger tables.
- **Shell & brand:** `#12263F` (harbor navy) serves as the primary operational anchor for platform navigation, settled commit states, and primary settlement commands.

### Currency Semantics
Currency identities must never swap, tint, or dilute:
- **INR (Indian Rupee):** `#D9922B` (marigold) for visual tracks, active fills, and status flags. For all text readouts, badges, and contrast-critical scenarios, `#8A5A0B` is mandatory to guarantee WCAG AAA compliance against chalk or white.
- **SGD (Singapore Dollar):** `#167C8B` (lagoon) for operational rails and nodes. For text readouts, badge copy, and data values, `#0F5560` is mandatory.
- **Overlap lens intersection:** When INR and SGD mutual commitments lock, the intersection is rendered in deep teal `#0C454E` or an overlaid 50% multiply tint confirming atomic sync.

### State & Execution Taxonomy
States are conveyed through a strict two-axis system of color and visual pattern:
- **Settled / Finalized:** Solid fill in `#12263F` (shell navy) or the respective currency primary color. Signifies finalized value transfer.
- **Escrow / Held:** 45-degree diagonal hatched pattern (2px line, 4px spacing) in the designated currency color over a 10% tinted background. Indicates funds locked under cryptographic hash-time lock contracts (HTLC).
- **Proposed / Pending:** Border-only outline (1.5px stroke, no internal fill) with a transparent interior. Indicates pre-settlement intent.
- **Refused / Rejected:** `#B5413A` (brick) for settlement disputes, timeout rollbacks, and failed balance checks.
- **Expired / Terminated / Neutral:** `#7C8A96` (slate) for lapsed settlement windows and inactive participant desks.

## Typography

Typography delivers immediate legibility during sub-second ledger updates. The system pairs the mechanical authority of `Space Grotesk` with the hyper-legible utility of `Atkinson Hyperlegible Next`.

### Rules & Formatting
- **Casing enforcement:** Strict sentence case across the entire interface. All-caps labels, uppercase table headers, and all-caps button text are strictly prohibited.
- **Tabular figures:** All financial values, amounts, exchange ratios, timestamps, and hash prefixes must declare `font-variant-numeric: tabular-nums`. Digits must align vertically down balance columns without horizontal drift.
- **Alignment:** Financial values, balances, and exchange rates must align right. Descriptive ledger attributes, counterparties, and settlement identifiers align left. Status indicators and atomic flags align center.
- **Micro-labels:** Monospace fonts are prohibited for UI micro-labels. Ledger hashes, participant LEIs (Legal Entity Identifiers), and contract addresses utilize `Atkinson Hyperlegible Next` in `body-sm` with tabular character metrics.

## Layout & Spacing

The layout is built on a responsive, fixed-density workbench model. Wholesale settlement environments require continuous visibility over real-time order books, queue depths, and incoming message pipelines without window shifting.

### Workbench Structure
- **Desktop (1440px and above):** 12-column synchronized grid with 24px (`space-lg`) gutters and 32px (`margin-lg`) canvas margins. Side utility panels (such as inspection logs and counterparty queues) snap to fixed 380px widths, while the twin-lane settlement rail spans the remaining flexible grid width.
- **Tablet / Operational Console (1024px – 1439px):** 8-column layout with 20px gutters. Collapsible side panels convert into pinned structural rails.
- **Reflow rules:** The twin-lane settlement rail never breaks vertically into stacked disconnected cards. If screen width contracts, the rail scrolls horizontally along its linear time continuum while keeping the vertical commit axis pinned to the current viewport center.

## Elevation & Depth

This design system avoids decorative dropshadows. Depth and visual stratification are engineered through flat surface steps and border contrasts.

### Elevation Tiers
1. **Canvas base (`#F3F5F4`):** The structural floor of the viewport.
2. **Standard panels & rails (`#FFFFFF`):** Flat panels placed on the chalk canvas, defined by a 1px solid border in `#D3DBD9`. Zero box shadow.
3. **Active ledger focus / Selected row:** Highlighting occurs through a 1px solid inner border in `#12263F` and an ultra-subtle tint (`#F8FAF9`).
4. **Slide-out inspection drawer (Single exception):** When inspecting an individual cryptographic settlement proof or dispute dossier, the drawer uses an ambient structural shadow: `box-shadow: -12px 0 32px rgba(18, 38, 63, 0.08)`. The drawer border remains 1px solid `#D3DBD9`.

## Shapes

The geometric architecture is crisp and functional:

- **Panels & modular containers:** Explicit 14px corner radius (`rounded: 14px`). This provides an architectural boundary against the `#F3F5F4` background without rounding off into soft consumer forms.
- **Interactive inputs & table buttons:** Explicit 6px corner radius (`rounded: 6px`).
- **Settlement rails, execution tracks & nodes:** Strictly square-ended (`0px` or `2px` maximum). The settlement pipeline represents a rigid, physical conduit for capital; rounded pills on rail progress tracks are forbidden.
- **Overlap lens motif:** Two intersecting semi-circles (radius 16px) with an overlap zone that forms a sharp vesica-piscis style geometry, indicating cryptographic interlocking of the INR and SGD legs.

## Components

### Twin-Lane Settlement Rail (Signature Component)
The twin-lane settlement rail sits at the visual center of every active PvP trade ticket.
- **Structure:** Two horizontal tracks running parallel, separated by a 12px structural channel. The upper track hosts INR (`#D9922B`); the lower track hosts SGD (`#167C8B`).
- **Shared commit vertical:** A vertical rule in `#12263F` (2px width) intersects both tracks at the exact horizontal timestamp of mutual contract satisfaction.
- **States on the rail:**
  - *Proposed:* 1.5px border of track color, white center.
  - *In escrow:* 45-degree hatched interior in track color.
  - *Settled:* Solid color block with a 2px vertical edge stopping flush at the commit line.
  - *Reversed / Broken:* Brick (`#B5413A`) cross-hatch terminating prior to the commit line.

### Overlap Lens Motif
A geometric confirmation badge positioned at settlement execution nodes:
- Two 24px circles or semi-discs: Left disc in INR marigold (`#D9922B`), right disc in SGD lagoon (`#167C8B`), overlapping by 8px.
- The shared central lens is rendered in deep teal `#0C454E` or cross-patterned fill, confirming mutual signing.

### Buttons & Action Triggers
- **Primary action (Commit / Authorize):** Solid `#12263F` (harbor navy) background, text in pure white (`#FFFFFF`), 6px border radius, 0px border. Never include directional arrows (`->` or `→`). Casing is strict sentence case: "Execute settlement", "Authorize transfer".
- **Secondary action (Hold / Verify):** Surface `#FFFFFF`, 1px solid `#12263F` border, `#12263F` text, 6px radius.
- **Destructive action (Refuse / Abort):** Surface `#FFFFFF`, 1px solid `#B5413A` border, `#B5413A` text, 6px radius.
- **Active state:** Scale transform of 0.99 with no box shadows.

### Input Fields & Controls
- **Form inputs:** Height 38px, white background `#FFFFFF`, 1px solid `#D3DBD9` border, 6px radius. Focused state transitions border to `#12263F` (1.5px solid) with zero glow or blur.
- **Currency amount fields:** Right-aligned numerical entry using `Space Grotesk`, `font-variant-numeric: tabular-nums`. The static currency designator ("inr" or "sgd") is placed left-aligned in sentence-style lowercase or standard banking ISO format in `Atkinson Hyperlegible Next` (`#7C8A96`).

### Checkboxes & Segmented Radios
- **Checkboxes:** 16px square, 2px corner radius. Unchecked is 1.5px border `#D3DBD9` on `#FFFFFF`. Checked is solid `#12263F` fill with a sharp 1.5px white checkmark icon.
- **Segmented filters:** Container `#F3F5F4` with a 1px border `#D3DBD9`. Active item is `#FFFFFF` panel with 4px radius and 1px border `#D3DBD9`. All labels use sentence case.

### Ledger Tables & Lists
- **Headers:** 1px solid bottom border in `#D3DBD9`. Background `#F3F5F4` or `#FFFFFF`. Text style `label-sm` in `#7C8A96`, sentence case.
- **Rows:** Minimum height 48px, bottom border 1px solid `#F3F5F4`. Alternating zebra stripes are prohibited; separation is achieved purely through 1px horizontal dividers.
- **Amount columns:** Right-aligned, `Space Grotesk` tabular figures, color-coded via `#8A5A0B` (INR) and `#0F5560` (SGD).