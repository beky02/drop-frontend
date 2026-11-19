# @drop/ui

The design system: `styles.css` (Tailwind v4 entry, design tokens as theme variables) and the components
from design-spec §3 with every state, each with a Storybook story and a behaviour test.

**Built in:** F01a (Tailwind entry, font stacks, Storybook setup); F03 (tokens and components).

**Rules:** presentational only — props in, no data fetching, no `@drop/api` or `@drop/live`. Colours,
radii and type come from the tokens, never a raw hex. Touch targets ≥ 48 px; Amharic text ≥ 13 px with
line-height ≥ 1.5.

```bash
pnpm storybook   # http://localhost:6006
```
