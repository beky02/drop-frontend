#!/usr/bin/env node
// PreToolUse (Edit|Write|MultiEdit|NotebookEdit): block edits to the contract copy,
// generated files and env files; ask before changing the workflow or the source docs.
import { readFileSync } from "node:fs";
import { basename, relative, resolve } from "node:path";

const DENY = [
  [
    "contracts/",
    "Synced copy of drop-backend's contract. Ask for a change with /contract-request; once drop-backend changes it, run `pnpm contract:sync`.",
  ],
  ["packages/api/src/schema.d.ts", "Generated from contracts/openapi.yaml by `pnpm contract:sync`."],
  [
    "packages/live/src/ws-types.ts",
    "Generated from contracts/ws-events.schema.json by `pnpm contract:sync`.",
  ],
  [
    "packages/api/src/implemented.gen.ts",
    "Generated from the contract's `x-implemented` marks by `pnpm contract:sync` (F22).",
  ],
];
const ASK = [
  [".claude/", "This changes the Claude Code workflow, agents, hooks or permissions."],
  ["CLAUDE.md", "This changes the project instructions."],
  [
    "docs/prd.md",
    "The PRD is a source document. A conflict goes in plan.md and to the user, not into an edit.",
  ],
  [
    "docs/tdd.md",
    "The TDD is a source document. A conflict goes in plan.md and to the user, not into an edit.",
  ],
  ["docs/design/design-spec.md", "This is the UI source of truth."],
  ["docs/design/frames/", "Frames are exported from Claude Design; re-export instead of editing."],
  ["docs/decisions/", "Accepted ADRs; a new decision gets a new ADR file."],
];

const input = (() => {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
})();
const path = input.tool_input?.file_path ?? input.tool_input?.notebook_path;
if (!path) process.exit(0);

const root = resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || ".");
let rel = relative(root, resolve(root, path)).split("\\").join("/");
if (rel.startsWith("..")) process.exit(0); // outside the project: normal rules apply
// A lane task's worktree lives in .claude/worktrees/<name>/. Judge its files from the worktree's own
// root, so its source files don't ask as if they were workflow files, and its contracts/ stays blocked.
const inWorktree = /^\.claude\/worktrees\/[^/]+\/(.+)$/.exec(rel);
if (inWorktree) rel = inWorktree[1];

const decide = () => {
  const name = basename(rel);
  if (name.startsWith(".env") && name !== ".env.example") {
    return ["deny", "Environment files hold secrets; edit them yourself."];
  }
  for (const [prefix, why] of DENY) {
    if (rel === prefix || rel.startsWith(prefix)) return ["deny", why];
  }
  for (const [prefix, why] of ASK) {
    if (rel === prefix || rel.startsWith(prefix)) return ["ask", `${why} Confirm it is intended.`];
  }
  return null;
};

const verdict = decide();
if (verdict) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: verdict[0],
        permissionDecisionReason: `${rel}: ${verdict[1]}`,
      },
    }),
  );
}
