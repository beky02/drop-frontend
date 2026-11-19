# Practice drop runs only in the client

**Status:** accepted · 19 Nov 2026

## Decision
`packages/practice` simulates bots locally; never imports api/live.

## Why
No server cost, no risk of bots in real drops.

## Consequences
Practice can't be tuned remotely without a release.
