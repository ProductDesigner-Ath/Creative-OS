# Creative OS UI kit (`packages/ui`)

The design system and component library for the Creative OS revamp. Everything here is pulled from the Figma file **Design Files** (`D7AULuKGTYI5madl4YiTdK`): pages 🎨 Foundations, ⚛️ Components — Atoms and 🧩 Components — Composites, read through the local Figma Desktop Bridge.

Stack: React 19, Tailwind CSS v4, Motion (motion.dev), Radix primitives, Lucide icons, Geist / Geist Mono. The first consumer is [`apps/web`](../../apps/web).

## Files

| File | What it holds |
| --- | --- |
| `tokens.css` | Every Figma variable as a `--co-*` CSS custom property: primitives (neutral, orange, status hues, alpha), semantic colour (bg, border, text, icon, brand, action, status, nav, chart), radius, size, type families, effect styles (shadows, bevels, glow, focus rings) and motion. |
| `theme.css` | Tailwind v4 bridge: maps the tokens to utilities, adds the type scale, and holds the shared CSS for micro-interactions (`co-press`, `co-shine`, `co-bevel`, `co-pop`, `co-ping`, `co-breathe`). |
| `src/*.jsx` | Components. `src/index.js` exports them all. |
| `assets/` | Exported auth artwork, sample avatars, logo tile. |

## Using it in an app

```css
/* app stylesheet */
@import "tailwindcss";
@import "../../../packages/ui/theme.css";
@source "../../../packages/ui/src";
```

```js
// vite.config.js — packages/ui has no node_modules of its own
resolve: {
  alias: {'@ui': '<repo>/packages/ui/src/index.js', '@ui-assets': '<repo>/packages/ui/assets'},
  dedupe: ['react', 'react-dom', 'motion', 'radix-ui', 'lucide-react', 'clsx', 'tailwind-merge', 'class-variance-authority'],
}
```

Wrap the app in `<MotionProvider>` so animations respect the OS "reduce motion" setting.

## Utility names

Tailwind v4 shares one `--color-*` namespace, so colour families carry a prefix:

- Backgrounds: `bg-canvas`, `bg-surface`, `bg-surface-raised`, `bg-input`, `bg-hover`, `bg-active`, `bg-panel`, `bg-app`
- Text: `text-fg-primary`, `text-fg-secondary`, `text-fg-tertiary`, `text-fg-muted`, `text-fg-label`, `text-fg-placeholder`
- Borders: `border-line-default`, `border-line-subtle`, `border-line-strong`, `border-line-input`
- Brand and status: `bg-brand`, `text-brand-text`, `bg-success-subtle`, `text-error`, `border-info-border` …
- Type (Figma text styles, size, line height, tracking and weight in one class): `text-display-xl`, `text-h1`…`text-h4`, `text-auth-title`, `text-body-lg/md/sm`, `text-label-md/sm`, `text-caption`, `text-badge`, `text-button-md/sm`, `text-numeric-lg/md`, `text-mono-md/sm`
- Radius: `rounded-xs/sm/md/lg/xl/2xl/3xl/full`, plus `rounded-control` (9), `rounded-nav` (10), `rounded-card` (20)
- Shadows: `shadow-xs…xl`, `shadow-card`, `shadow-input`, `shadow-bevel-primary`, `shadow-bevel-secondary`, `shadow-glow-brand`, `shadow-focus`, `shadow-focus-error`, `shadow-nav-active`

Default Tailwind colours, radii, shadows and font sizes are switched off on purpose, so anything off-system fails to style instead of slipping in.

## Components

| Component | Figma source | Notes |
| --- | --- | --- |
| `Button` | Atoms / Button | `primary`, `secondary`, `brand`, `ghost`, `destructive` · `sm`/`md`/`lg` · `loading`, `leadingIcon`, `trailingIcon`, `block` |
| `Input`, `PasswordInput` | Atoms / Input, Password input | `invalid`, `leadingIcon`, `trailing`; password toggles visibility |
| `FormField` | Composites / Form field | Label, required asterisk, hint or error, wires `id` / `aria-describedby` |
| `Checkbox` | Atoms / Checkbox | Checked, indeterminate, disabled |
| `TextLink`, `Divider`, `RowHighlight`, `Kbd` | Atoms / Link, Divider; Composites / Row highlight | |
| `SocialButton` | Atoms / Social sign-in button | Google / Apple, icon or full layout |
| `Badge`, `PriorityTag` | Atoms / Badge; Priority Status | Six tones; light priority pills |
| `Avatar`, `AvatarStack` | Atoms / Avatar | XS–LG, initials, icon or image |
| `ProgressBar` | Project updates track | `brand` or `danger` |
| `Logo` | Composites / Logo | Tile, squid mark, full |
| `AuthShell`, `AuthHeader`, `AuthTitle`, `StepIndicator`, `CodeInput`, `SocialSignIn` | Composites / Auth shell, Auth header, Auth title, Step indicator, Code input, Social sign-in | Code input supports paste and arrow keys |
| `Segmented` | Composites / Segmented; Atoms / Tab | `variant="tabs"` for the Tab look |
| `Dropdown` | Composites / Dropdown | Radix menu, keyboard accessible |
| `SearchField`, `IconButton`, `CardLink` | Composites / Search field, Icon button, Card link | |
| `Card`, `CardHeader`, `Stat` | Dashboard cards | Card enters with the page stagger; `Stat` counts up |
| `Sidebar`, `NavRow`, `ProfileMenu`, `GlobalHeader` | Composites / Sidebar, Nav row, Sub row, Profile, Global header | Collapsible sidebar, expandable groups |
| `BarChart`, `SparkBars`, `DotMatrix`, `SplitBar`, `MiniBar` | Dashboard v2 charts | Pure CSS/DOM, no chart library |
| `MotionProvider`, `Reveal`, `CountUp`, `Shake` | n/a | Motion helpers |

The live gallery is at `#/components` in `apps/web`.

## Motion

The rules are in `src/motion.jsx`: animate only transform and opacity, keep it between 120 and 600ms on ease-out curves, use springs for things that move under the pointer, and respect reduced motion (`MotionConfig reducedMotion="user"` plus a CSS guard in `theme.css`).

| Interaction | Where |
| --- | --- |
| Press dip (scale 0.97) | Buttons, social buttons, nav rows, menus, icon buttons |
| Shine sweep on hover | Primary and brand buttons |
| Trailing chevrons nudge right | Buttons, card links, revenue pill |
| Selected pill glides (shared layout) | Segmented, tabs, sidebar active row |
| Popover fade + scale from trigger | Dropdown, profile menu |
| Staggered entrance | Auth forms, dashboard cards, gallery |
| Bars grow, dots rise, tracks fill on first view | All charts and progress bars |
| Numbers count up | `Stat`, cold-email count |
| Error shake | Auth forms on a failed submit |
| Step slide | Sign-up steps move left or right |
| Check pop | Checkbox, password rules, dropdown check |
| Live ping | Notification dot |
| Slow breathing glow | Auth portal art |

## Deviations from Figma (intentional)

- Figma's 2px focused input stroke is drawn as a 1px border plus a 1px ring, so focusing a field doesn't shift the layout.
- Button gradient hairlines are drawn on a masked pseudo element (`co-bevel`), so translucent fills stay clean.
- The card radial sheen is approximated as `radial-gradient(120% 90% at 50% 0%, …)` because Figma's gradient transform doesn't map exactly to CSS.
- The dashboard is responsive below 1440px (cards wrap to two columns and then one). Figma only has the 1440 frame.
