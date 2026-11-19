#!/usr/bin/env node
// SessionStart: tell Claude where things stand (git, tasks in flight, whether F01 has
// built the workspace, contract drift against drop-backend, frames, dev servers) so a
// resumed or compacted session picks up where it left off. Never fails the session.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const input = (() => {
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
})();
const root = resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || ".");
const git = (...args) => {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
};
const lines = [];

// Git
if (git("rev-parse", "--is-inside-work-tree") !== "true") {
  lines.push(
    "Not a git repository yet: /task needs one (KICKOFF §5 step 1: git init, first commit on main).",
  );
} else {
  lines.push(`Git branch: ${git("rev-parse", "--abbrev-ref", "HEAD") || "none (no commits yet)"}.`);
  if (git("rev-parse", "--verify", "--quiet", "main") !== null) {
    const unmerged = (
      git("branch", "--list", "task/*", "--no-merged", "main", "--format=%(refname:short)") || ""
    )
      .split("\n")
      .filter(Boolean);
    if (unmerged.length) lines.push(`Unmerged task branches: ${unmerged.join(", ")}.`);
  }
}

// Tasks in flight (status in each spec's frontmatter)
const tasksDir = join(root, "docs", "tasks");
const active = (existsSync(tasksDir) ? readdirSync(tasksDir, { withFileTypes: true }) : [])
  .filter((d) => d.isDirectory() && /^F\d+[a-z]?$/.test(d.name))
  .flatMap((d) => {
    const spec = join(tasksDir, d.name, "spec.md");
    if (!existsSync(spec)) return [];
    const front = readFileSync(spec, "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
    const status = front.match(/^status:\s*(\S+)/m)?.[1];
    return ["planned", "in_progress", "verifying", "blocked"].includes(status)
      ? [`${d.name} (${status})`]
      : [];
  });
if (active.length) {
  lines.push(
    `Tasks in flight: ${active.join(", ")}. Read docs/tasks/<id>/plan.md and report.md before continuing; resume with /task <id>.`,
  );
}

// Workspace bootstrap (F01)
if (!existsSync(join(root, "package.json"))) {
  lines.push(
    "No package.json yet: F01 (monorepo skeleton) is not done, so no pnpm command exists. Start with /task F01.",
  );
} else if (!existsSync(join(root, "node_modules"))) {
  lines.push("Dependencies not installed: run pnpm install.");
}

// Contract drift against drop-backend (byte comparison of the synced files)
const src = resolve(root, process.env.CONTRACTS_SRC || "../drop-backend/contracts");
const here = join(root, "contracts");
if (existsSync(src)) {
  const golden = existsSync(join(src, "golden"))
    ? readdirSync(join(src, "golden"))
        .filter((f) => f.endsWith(".csv"))
        .map((f) => `golden/${f}`)
    : [];
  const files = ["openapi.yaml", "ws-events.schema.json", ...golden].filter((f) =>
    existsSync(join(src, f)),
  );
  const differ = files.filter(
    (f) =>
      !existsSync(join(here, f)) ||
      !readFileSync(join(src, f)).equals(readFileSync(join(here, f))),
  );
  const version = existsSync(join(here, "VERSION"))
    ? readFileSync(join(here, "VERSION"), "utf8").trim()
    : "unknown";
  lines.push(
    differ.length
      ? `contracts/ (VERSION ${version}) differs from ${relative(root, src)}: ${differ.slice(0, 4).join(", ")}${differ.length > 4 ? ` and ${differ.length - 4} more` : ""}. Ask before syncing (pnpm contract:sync, its own PR — contracts/SYNC.md).`
      : `contracts/ matches drop-backend (VERSION ${version}).`,
  );
} else {
  lines.push(`drop-backend contracts not found at ${relative(root, src)}; contract drift not checked.`);
}

// Design frames
const frames = join(root, "docs", "design", "frames");
if (!existsSync(frames) || !readdirSync(frames).some((f) => f.endsWith(".dc.html"))) {
  lines.push(
    "docs/design/frames/ has no exported frames: UI tasks compare against design-spec.md only (docs/design/README.md says how to export).",
  );
}

// Dev servers
if (existsSync(join(root, "package.json"))) {
  const probe = async (port) => {
    try {
      await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(1000) });
      return true;
    } catch {
      return false;
    }
  };
  const [miniapp, admin] = await Promise.all([probe(3000), probe(3001)]);
  lines.push(
    `Dev servers: miniapp :3000 ${miniapp ? "up" : "down"}, admin :3001 ${admin ? "up" : "down"}.`,
  );
}

console.log(
  JSON.stringify({
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: lines.join(" ") },
  }),
);
