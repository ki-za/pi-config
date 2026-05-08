import path from "node:path";
import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

type TmuxNvimTarget = {
  windowId: string;
  windowName: string;
  windowIndex: number;
  paneId: string;
};

function shellQuote(value: string) {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function escapeVimSingleQuoted(value: string) {
  return value.replace(/'/g, "''");
}

function toAbsolute(cwd: string, filePath: string) {
  return path.isAbsolute(filePath)
    ? path.normalize(filePath)
    : path.resolve(cwd, filePath);
}

function parseCurrentWindowIndex(output: string) {
  const parsed = Number.parseInt(output.trim(), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseNvimTargets(output: string): TmuxNvimTarget[] {
  return output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [windowId, windowName, windowIndex, paneId] = line.split("\t");
      if (!windowId || !windowName || !windowIndex || !paneId) return undefined;

      const parsedWindowIndex = Number.parseInt(windowIndex, 10);
      if (!Number.isFinite(parsedWindowIndex)) return undefined;

      return {
        windowId,
        windowName,
        windowIndex: parsedWindowIndex,
        paneId,
      } satisfies TmuxNvimTarget;
    })
    .filter((target): target is TmuxNvimTarget => Boolean(target));
}

function rankTarget(target: TmuxNvimTarget, currentWindowIndex: number) {
  return {
    distance: Math.abs(target.windowIndex - currentWindowIndex),
    rootBonus: target.windowName === "root" ? 0 : 1,
    index: target.windowIndex,
  };
}

function pickClosestTarget(
  targets: TmuxNvimTarget[],
  currentWindowIndex: number,
) {
  return [...targets].sort((a, b) => {
    const aRank = rankTarget(a, currentWindowIndex);
    const bRank = rankTarget(b, currentWindowIndex);

    return (
      aRank.distance - bRank.distance ||
      aRank.rootBonus - bRank.rootBonus ||
      aRank.index - bRank.index
    );
  })[0];
}

async function getCurrentWindowIndex(pi: ExtensionAPI) {
  const result = await pi.exec("tmux", ["display-message", "-p", "#{window_index}"], {
    timeout: 2000,
  });

  return result.code === 0 ? parseCurrentWindowIndex(result.stdout) : 0;
}

async function getNvimTargets(pi: ExtensionAPI) {
  const result = await pi.exec(
    "tmux",
    [
      "list-panes",
      "-s",
      "-F",
      "#{window_id}\t#{window_name}\t#{window_index}\t#{pane_id}\t#{pane_current_command}",
    ],
    { timeout: 2000 },
  );

  if (result.code !== 0) return [];

  return parseNvimTargets(
    result.stdout
      .split("\n")
      .filter((line) => line.endsWith("\tnvim"))
      .map((line) => line.replace(/\tnvim$/, ""))
      .join("\n"),
  );
}

async function openInExistingNvim(
  pi: ExtensionAPI,
  target: TmuxNvimTarget,
  filePath: string,
) {
  const escapedPath = escapeVimSingleQuoted(filePath);
  const nvimCommand = `:execute 'edit ' . fnameescape('${escapedPath}')`;
  const command = `tmux send-keys -t ${shellQuote(target.paneId)} Escape ${shellQuote(nvimCommand)} C-m && tmux select-window -t ${shellQuote(target.windowId)}`;

  return pi.exec("sh", ["-lc", command], { timeout: 5000 });
}

async function openInNewNvimWindow(
  pi: ExtensionAPI,
  cwd: string,
  filePath: string,
) {
  return pi.exec(
    "tmux",
    ["new-window", "-n", "nvim", "-c", cwd, `nvim ${shellQuote(filePath)}`],
    { timeout: 5000 },
  );
}

export async function openFileInTmuxNvim(
  pi: ExtensionAPI,
  cwd: string,
  filePath: string,
) {
  const absoluteFilePath = toAbsolute(cwd, filePath);

  if (!process.env.TMUX) {
    return pi.exec("nvim", [absoluteFilePath], { cwd, timeout: 5000 });
  }

  const [currentWindowIndex, targets] = await Promise.all([
    getCurrentWindowIndex(pi),
    getNvimTargets(pi),
  ]);
  const target = pickClosestTarget(targets, currentWindowIndex);

  if (target) return openInExistingNvim(pi, target, absoluteFilePath);
  return openInNewNvimWindow(pi, cwd, absoluteFilePath);
}
