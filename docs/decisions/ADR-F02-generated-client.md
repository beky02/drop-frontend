# Typed API from the backend contract

**Status:** accepted · 19 Nov 2026

## Decision
`openapi-typescript` generates types from `contracts/openapi.yaml`; `openapi-fetch` + TanStack Query hooks wrap it in `packages/api`.

## Why
Two repos, one contract. ~6 kB runtime; compile errors when the backend changes.

## Consequences
Contract sync is a manual step (`pnpm contract:sync`) per backend release.
