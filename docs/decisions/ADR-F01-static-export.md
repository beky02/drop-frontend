# Mini-app is a Next.js static export

**Status:** accepted · 19 Nov 2026

## Decision
`output: 'export'` with query-param routes; no server features in apps/miniapp.

## Why
The telebirr WebView loads H5 from a whitelisted domain; flat files are cheapest, fastest and simplest to host in-country. Next.js static export forbids dynamic segments without generateStaticParams, cookies, rewrites, Server Actions and default image optimisation.

## Consequences
All data is client-fetched; deep links use `?id=`; nginx `try_files` config needed.
