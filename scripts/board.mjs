#!/usr/bin/env node
// The task board at a glance, for the project-lead agent, /next and the SessionStart hook. It reads each task's
// status and dependencies from its spec frontmatter (docs/tasks/<ID>/spec.md, in the working tree) and lists:
// tasks in flight, ready tasks (`todo` with every dependency done), tasks still waiting on another task, blocked
// tasks, parent tasks (F07 stays `in_progress` while one of F07a… is open), branches not merged into main, open
// contract requests, and the "Next:" line of docs/tasks/README.md. It changes nothing. `superseded` (F20a: the work
// moved to other tasks, e.g. F14 → F27 + F28) counts as done everywhere: dependencies, open splits, the Done list.
//
//   node scripts/board.mjs           the summary
//   node scripts/board.mjs --json    the same as JSON
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TASK_ID = /^F\d+[a-z]?$/;
const IN_FLIGHT = ["in_progress", "planned", "verifying"];
/** Closed: finished, or replaced by other tasks (F20a). */
const CLOSED = ["done", "superseded"];
const isClosed = (status) => CLOSED.includes(status);

/** A frontmatter value without its trailing `# comment`; a quoted value keeps everything between its quotes. */
function value(front, name) {
  const raw = front.match(new RegExp(`^${name}:[ \\t]*(.*)$`, "m"))?.[1]?.trim();
  if (raw === undefined) return undefined;
  const quoted = raw.match(/^"((?:[^"\\]|\\.)*)"/);
  return quoted ? quoted[1].replace(/\\"/g, '"') : raw.replace(/\s+#.*$/, "").trim();
}

/** The fields the board needs from a spec's text: `{ id, title, status, dependsOn }`. */
export function parseSpec(text) {
  const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
  const deps = (value(front, "depends_on") ?? "[]").replace(/^\[|\]$/g, "");
  return {
    id: value(front, "id") ?? "",
    title: value(front, "title") ?? "",
    status: value(front, "status") ?? "unknown",
    dependsOn: deps
      .split(",")
      .map((dep) => dep.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean),
  };
}

const byId = (a, b) => a.id.localeCompare(b.id, "en", { numeric: true });

/** Tasks → `{ inFlight, ready, waiting, blocked, parents, done }`; each waiting task names its `missing` deps. */
export function buildBoard(tasks) {
  const status = new Map(tasks.map((task) => [task.id, task.status]));
  const splitsOf = (id) =>
    tasks.filter((task) => task.id.length === id.length + 1 && task.id.startsWith(id));
  const board = { inFlight: [], ready: [], waiting: [], blocked: [], parents: [], done: [] };
  for (const task of [...tasks].sort(byId)) {
    const splits = splitsOf(task.id);
    if (isClosed(task.status)) board.done.push(task);
    else if (splits.length) {
      const open = splits.filter((split) => !isClosed(split.status)).map((split) => split.id);
      board.parents.push({ ...task, open });
    } else if (task.status === "blocked") board.blocked.push(task);
    else if (IN_FLIGHT.includes(task.status)) board.inFlight.push(task);
    else {
      const missing = task.dependsOn.filter((dep) => !isClosed(status.get(dep)));
      if (missing.length) board.waiting.push({ ...task, missing });
      else board.ready.push(task);
    }
  }
  return board;
}

/** The `- **Next:**` bullet of README's "## Next up" (with its indented continuation lines), without link syntax. */
export function nextLine(readme) {
  const bullet = readme.match(/^- \*\*Next:\*\*[ \t]*(.+(?:\r?\n[ \t]+\S.*)*)/m)?.[1];
  return (
    bullet
      ?.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/\s+/g, " ")
      .trim() ?? null
  );
}

function git(...args) {
  try {
    return execFileSync("git", args, {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

export function readTasks(tasksDir = join(ROOT, "docs/tasks")) {
  if (!existsSync(tasksDir)) return [];
  return readdirSync(tasksDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && TASK_ID.test(entry.name))
    .map((entry) => join(tasksDir, entry.name, "spec.md"))
    .filter((spec) => existsSync(spec))
    .map((spec) => parseSpec(readFileSync(spec, "utf8")));
}

function openRequests(dir = join(ROOT, "docs/contract-requests")) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => /^\d{3}-.*\.md$/.test(file))
    .sort()
    .map((file) => ({
      id: file.slice(0, 3),
      status: parseSpec(readFileSync(join(dir, file), "utf8")).status,
    }))
    .filter((request) => request.status !== "synced");
}

export function snapshot() {
  const hasMain = git("rev-parse", "--verify", "--quiet", "main") !== "";
  const unmerged = hasMain
    ? git(
        "branch",
        "--list",
        "task/*",
        "chore/*",
        "contracts/*",
        "--no-merged",
        "main",
        "--format=%(refname:short)\t%(contents:subject)",
      )
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const [branch, subject] = line.split("\t");
          return { branch, subject };
        })
    : [];
  const readme = join(ROOT, "docs/tasks/README.md");
  return {
    branch: git("rev-parse", "--abbrev-ref", "HEAD") || null,
    main: hasMain ? git("rev-parse", "--short", "main") : null,
    dirty: git("status", "--porcelain").split("\n").filter(Boolean).length,
    board: buildBoard(readTasks()),
    unmerged,
    openRequests: openRequests(),
    next: existsSync(readme) ? nextLine(readFileSync(readme, "utf8")) : null,
  };
}

const superseded = (done) => {
  const ids = done.filter((task) => task.status === "superseded").map((task) => task.id);
  return ids.length ? ` (superseded: ${ids.join(", ")})` : "";
};

export function format(snap) {
  const { board } = snap;
  const list = (tasks, show = (task) => `${task.id} ${task.title}`) =>
    tasks.length ? tasks.map((task) => `  - ${show(task)}`).join("\n") : "  - none";
  return [
    `Board — branch ${snap.branch ?? "?"}, main ${snap.main ?? "?"}, ${snap.dirty ? `${snap.dirty} uncommitted file(s)` : "clean"}`,
    `Next (docs/tasks/README.md): ${snap.next ?? "no '- **Next:**' line"}`,
    "In flight:",
    list(board.inFlight, (task) => `${task.id} (${task.status}) ${task.title}`),
    "Ready (todo, every dependency done or superseded):",
    list(board.ready),
    "Waiting on another task:",
    list(
      board.waiting,
      (task) => `${task.id} ${task.title} — waits for ${task.missing.join(", ")}`,
    ),
    "Blocked:",
    list(board.blocked),
    "Parents (open until their splits are done):",
    list(board.parents, (task) => `${task.id} — open: ${task.open.join(", ") || "none"}`),
    "Branches not merged into main:",
    list(snap.unmerged, (row) => `${row.branch} — ${row.subject}`),
    `Contract requests not synced: ${snap.openRequests.map((r) => `${r.id} (${r.status})`).join(", ") || "none"}`,
    `Done: ${board.done.length} tasks${superseded(board.done)}`,
  ].join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const snap = snapshot();
  console.log(process.argv.includes("--json") ? JSON.stringify(snap, null, 2) : format(snap));
}
