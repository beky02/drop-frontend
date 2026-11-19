# Tailwind v4 with design tokens

**Status:** accepted · 19 Nov 2026

## Decision
Tokens from the Claude Design system as CSS variables in `packages/ui/tokens.css`, exposed via Tailwind `@theme`.

## Why
Pixel-match the design quickly; one source of colours/type/radii.

## Consequences
Designers' changes must be copied into tokens.css.
