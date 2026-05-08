import fs from "node:fs";
import path from "node:path";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { openFileInTmuxNvim } from "./tmux-open";

const commandName = "diff";
const stateEntryName = "diff-state";

type DiffState = {
  cwd: string;
  changedFiles: string[];
  toolTouchedFiles: string[];
};

function getStringPath(input: unknown) {
  if (!input || typeof input !== "object" || !("path" in input))
    return undefined;
  return typeof input.path === "string" ? input.path : undefined;
}

function toAbsolute(cwd: string, filePath: string) {
  return path.isAbsolute(filePath)
    ? path.normalize(filePath)
    : path.resolve(cwd, filePath);
}

function toRelative(cwd: string, filePath: string) {
  const relative = path.relative(cwd, filePath);
  return relative && !relative.startsWith("..") && !path.isAbsolute(relative)
    ? relative
    : filePath;
}

function parseGitStatus(output: string, cwd: string) {
  const files = new Set<string>();

  for (const line of output.split("\n")) {
    if (line.length < 4) continue;

    // `git status --porcelain` format is two status columns, a space, then path.
    // Rename/copy entries look like `old -> new`; the destination is what we want to open.
    const rawPath = line.slice(3).trim();
    if (!rawPath) continue;

    const targetPath = rawPath.includes(" -> ")
      ? rawPath.split(" -> ").at(-1)
      : rawPath;
    if (!targetPath) continue;

    files.add(toAbsolute(cwd, targetPath.replace(/^"|"$/g, "")));
  }

  return files;
}

async function getGitChangedFiles(pi: ExtensionAPI, cwd: string) {
  const result = await pi.exec(
    "git",
    ["status", "--porcelain", "--untracked-files=all"],
    { cwd, timeout: 5000 },
  );

  if (result.code !== 0) return new Set<string>();
  return parseGitStatus(result.stdout, cwd);
}

function difference(current: Set<string>, baseline: Set<string>) {
  return new Set([...current].filter((file) => !baseline.has(file)));
}

function isDiffState(data: unknown): data is DiffState {
  if (!data || typeof data !== "object") return false;
  if (!("cwd" in data) || !("changedFiles" in data) || !("toolTouchedFiles" in data)) {
    return false;
  }

  return (
    typeof data.cwd === "string" &&
    Array.isArray(data.changedFiles) &&
    data.changedFiles.every((file) => typeof file === "string") &&
    Array.isArray(data.toolTouchedFiles) &&
    data.toolTouchedFiles.every((file) => typeof file === "string")
  );
}

export default function (pi: ExtensionAPI) {
  let gitBaseline = new Set<string>();
  let changedFiles = new Set<string>();
  let toolTouchedFiles = new Set<string>();

  pi.on("session_start", async (_event, ctx) => {
    changedFiles = new Set();
    toolTouchedFiles = new Set();

    for (const entry of ctx.sessionManager.getEntries()) {
      if (entry.type !== "custom" || entry.customType !== stateEntryName) continue;
      if (!isDiffState(entry.data) || entry.data.cwd !== ctx.cwd) continue;

      changedFiles = new Set(entry.data.changedFiles.map((file) => toAbsolute(ctx.cwd, file)));
      toolTouchedFiles = new Set(entry.data.toolTouchedFiles.map((file) => toAbsolute(ctx.cwd, file)));
    }

    gitBaseline = await getGitChangedFiles(pi, ctx.cwd);
  });

  pi.on("agent_start", async (_event, ctx) => {
    toolTouchedFiles = new Set();
    changedFiles = new Set();
    gitBaseline = await getGitChangedFiles(pi, ctx.cwd);
  });

  pi.on("tool_result", (event, ctx) => {
    if (event.toolName !== "edit" && event.toolName !== "write") return;

    const filePath = getStringPath(event.input);
    if (!filePath) return;

    toolTouchedFiles.add(toAbsolute(ctx.cwd, filePath));
  });

  pi.on("agent_end", async (_event, ctx) => {
    const gitChanged = await getGitChangedFiles(pi, ctx.cwd);
    changedFiles = new Set([
      ...difference(gitChanged, gitBaseline),
      ...toolTouchedFiles,
    ]);

    pi.appendEntry(stateEntryName, {
      cwd: ctx.cwd,
      changedFiles: [...changedFiles].sort(),
      toolTouchedFiles: [...toolTouchedFiles].sort(),
    } satisfies DiffState);

    if (changedFiles.size > 0) {
      ctx.ui.notify(
        `${changedFiles.size} changed file(s). Run /${commandName} to view/open in Neovim.`,
        "info",
      );
    }
  });

  pi.registerCommand(commandName, {
    description: "Show files changed by the last agent run and open one in tmux Neovim",
    handler: async (args, ctx) => {
      await ctx.waitForIdle();

      const arg = args.trim();
      if (arg === "clear") {
        changedFiles     = new Set();
        toolTouchedFiles = new Set();
        gitBaseline      = await getGitChangedFiles(pi, ctx.cwd);
        pi.appendEntry(stateEntryName, {
          cwd: ctx.cwd,
          changedFiles: [],
          toolTouchedFiles: [],
        } satisfies DiffState);
        ctx.ui.notify("Cleared changed file list", "info");
        return;
      }

      const files = [...changedFiles]
        .map((file) => toAbsolute(ctx.cwd, file))
        .filter((file) => fs.existsSync(file))
        .sort((a, b) =>
          toRelative(ctx.cwd, a).localeCompare(toRelative(ctx.cwd, b)),
        );
      if (files.length === 0) {
        ctx.ui.notify(
          "No changed files tracked from the last agent run",
          "info",
        );
        return;
      }

      if (arg === "list") {
        ctx.ui.notify(
          `Changed files:\n${files.map((file) => `- ${toRelative(ctx.cwd, file)}`).join("\n")}`,
          "info",
        );
        return;
      }

      if (arg) {
        ctx.ui.notify(
          `Unknown /${commandName} argument: ${arg}. Try /${commandName}, /${commandName} list, or /${commandName} clear.`,
          "warning",
        );
        return;
      }

      const labels = files.map((file) => toRelative(ctx.cwd, file));
      const selected = await ctx.ui.select("Open changed file in Neovim", labels);
      if (!selected) return;

      const selectedIndex = labels.indexOf(selected);
      const file          = files[selectedIndex];
      if (!file) return;

      const result = await openFileInTmuxNvim(pi, ctx.cwd, file);
      if (result.code === 0) {
        ctx.ui.notify(`Opened ${selected} in Neovim`, "info");
      } else {
        ctx.ui.notify(
          result.stderr.trim() || `Failed to open ${selected} in Neovim`,
          "error",
        );
      }
    },
  });
}
