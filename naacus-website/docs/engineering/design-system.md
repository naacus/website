# NAACUS Design System

> **Category:** 🛠 Engineering | **Audience:** Developers & designers
> **Last Updated:** December 24, 2026 | [← Docs Index](../readme.md)

Live reference: **`/design-system`** (not linked in navigation, `noindex`).
Shareable design kit (tokens, components, brand book): https://claude.ai/artifact/5iqZ5sgXVGDf9jWqxgAq9m
Mockups: [`docs/design/mockups/`](../design/mockups/).

## Principles

1. **Calm and institutional:** generous whitespace and one clear primary action per view.
2. **The logo is the palette.** Every brand colour is sampled from `public/images/naacus-logo.jpg`: globe blue carries actions, the sunburst is the highlight on blue, the wordmark/Africa greens mark small accents, the ring indigo sets the logotype. Don't add colours the seal doesn't have.
3. **Light surfaces separate sections** (white → ivory → leaf tint). At most one deep-blue band per page.
4. **Serif display, sans UI.** `h1`/`h2` render in Source Serif 4 site-wide; everything else uses Inter.
5. **Contrast rule:** logo greens and the sunburst are too light for text on light grounds. Use `leaf.text` for green text; use `sun.main` only on blue.
6. **Fluent icons only.** Don't use emoji as icons.

## Tokens: `src/config/theme.js`

| Group | Key tokens |
|---|---|
| Logo blue | `colors.primary.main #0047B9` ★ globe · `.dark #003A99` hover · `.darkest #041A47` footer/band · `.light #2E6AD1` focus |
| Logo indigo | `colors.indigo.main #3E4192` ★ ring lettering (header logotype) |
| Logo leaf | `colors.leaf.main #96C94A` ★ wordmark · `.bright #AAD047` ★ Africa (decorative) · `.text #4B7413` (text-safe) · `.light #F2F7E8` |
| Logo sun | `colors.sun.main #FFF687` ★ sunburst (highlight on blue) · `.light #FFFBD1` · `.olive #6B6D00` (IHS, darkened) |
| Ink | `colors.ink.strong #121A36`, `.body #2E3450`, `.muted #5B6078` |
| Surfaces | `colors.surface.white`, `.ivory #FAFAF3`, `.leaf #F2F7E8`, `.mist #EAF1FC`, `.line #E3E6DC` |
| Fonts | `fonts.serif` (Source Serif 4 Variable), `fonts.sans` (Inter Variable), self-hosted via `@fontsource-variable/*` |
| Radius | `xs 4 · sm 8 · md 12 · lg 14 · card 16 · xl 20 · panel 24 · pill 999` |
| Shadows | `card`, `cardHover`, `md`, `lg` (soft, navy-tinted) |

`customTheme` is the site-wide Fluent theme (brand ramp built around the logo blue `#0047B9`, Inter, 8px radii) and is applied in `App.js`, so every Fluent `Button`, `Input`, `Field`, and so on picks up the brand automatically. CSS custom properties with the same values live in `src/index.css` (`--blue-700`, `--leaf-500`, `--sun-300`, `--surface-ivory`, …).

## Components: `src/components/ui`

```js
import { Button, Card, Container, Eyebrow, IconTile, Section, SectionHeading } from '../components/ui';
```

| Component | Props | Use |
|---|---|---|
| `Section` | `tone` white·ivory·leaf·mist·navy (`sand` = alias), `spacing` lg·md·sm·none, `divider` | Every page band; owns vertical rhythm (120/88/56px desktop). |
| `Container` | `size` narrow (760)·default (1200)·wide (1360) | Horizontal content column. |
| `SectionHeading` | `eyebrow`, `title`, `subtitle`, `align`, `tone`, `as`, `id` | Standard heading block. Pass `id` and set `aria-labelledby` on the section. |
| `Eyebrow` | `tone`, `centered` | Small uppercase label with a leaf-green rule (sunburst yellow on blue). |
| `Button` | `variant` primary·secondary·sun·outlineLight·link·linkLight (`gold` = alias), `size` md·lg, `href`, `icon`, `iconAfter`, `block` | All CTAs. Renders `<a>` when `href` is set. Use `sun`/`outlineLight`/`linkLight` on blue. |
| `Card` | `variant` elevated·outline·tinted, `interactive`, `as` | Feature grids, quotes, contact details. |
| `IconTile` | `tone` blue·sun·leaf·light (`navy`/`gold`/`green` = aliases), `size` md·lg | Wraps a Fluent icon (decorative, `aria-hidden`). |

### Page recipe

```jsx
<Section tone="ivory" aria-labelledby="programs-title">
  <Container>
    <SectionHeading id="programs-title" eyebrow={t('x.eyebrow')} title={t('x.title')} subtitle={t('x.subtitle')} />
    <div className={styles.grid}>
      <Card interactive>
        <IconTile><People24Regular /></IconTile>
        …
      </Card>
    </div>
  </Container>
</Section>
```

## Rules for contributors

- Merge Griffel classes with `mergeClasses(a, cond && b)`, **never** with template strings. Joining them as strings breaks override order (this is what kept the hero images hidden).
- Don't hardcode new hex values in components; import from `theme.js`.
- New copy goes in `locales/{en,fr}/*.json` (the source files). `translation.json` is generated from them before start, build and test; run `npm run check:translations` to check EN/FR parity.
- Header height is 76px (64px ≤768px). Pages using `PageWrapper` are already offset.

## Status

| Area | State |
|---|---|
| Tokens, fonts, Fluent theme, global type | ✅ Done (site-wide) |
| Header, footer | ✅ Redesigned |
| Homepage (hero, convention, mission, why join, benefits, ministries, testimonials, contact) | ✅ Built on the kit |
| Inner pages | 🟡 Inherit tokens, fonts, and brand colors; section layouts still to migrate to `Section`/`Card`/`IconTile` (emoji icons remain on About) |
