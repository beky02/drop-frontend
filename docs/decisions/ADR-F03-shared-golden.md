# Clock and fee maths shared via golden CSVs

**Status:** accepted · 19 Nov 2026

## Decision
`packages/core-ts` re-implements the backend's `app/core` clock/fees/limits and must pass the same CSVs.

## Why
Countdown, phase badge and next-fee hint must match the server to the second.

## Consequences
Two implementations to maintain; CSVs keep them honest.
