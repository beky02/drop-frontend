# Mini-app features

One folder per area, added by the task that builds it (KICKOFF §3): `home`, `drop`, `join`, `topup`, `live`, `result`, `claim`, `wallet`, `settings`, `practice`.

A feature composes `@drop/api` hooks, `@drop/live` and `@drop/ui` components; it never calls `fetch` itself.
