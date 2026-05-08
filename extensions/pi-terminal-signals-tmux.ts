/**
 * Persistent local replacement for npm:pi-terminal-signals.
 *
 * Emits Pi lifecycle terminal signals directly when outside tmux, wraps them in
 * tmux passthrough when running inside tmux so Ghostty can receive OSC 9;4 and
 * OSC 133 reliably, and mirrors the same lifecycle into a tiny Waybar state
 * file bridge.
 */

import { spawn } from "node:child_process";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";

const OSC = "\x1b]";
const BEL = "\x07";
const DCS = "\x1bP";
const ST = "\x1b\\";
const WAYBAR_SIGNAL = "RTMIN+11";
const DONE_TO_IDLE_MS = 4000;
const WAYBAR_STATE_FILE = join(homedir(), ".cache", "pi-terminal-signals", "state.json");
const TMUX_BADGE_SCRIPT = join(homedir(), ".config", "tmux", "scripts", "pi-window-badge.sh");

type PiWaybarState = "active" | "done" | "idle";

function wrapForTmux(payload: string) {
  return `${DCS}tmux;${payload.replace(/\x1b/g, "\x1b\x1b")}${ST}`;
}

function writeOSC(sequence: string) {
  const payload = `${OSC}${sequence}${BEL}`;
  process.stdout.write(process.env.TMUX ? wrapForTmux(payload) : payload);
}

function startProgress() {
  writeOSC("9;4;3");
}

function stopProgress() {
  writeOSC("9;4;0");
}

function markCommandDone() {
  writeOSC("133;D;0");
}

function signalWaybar() {
  try {
    const child = spawn("pkill", [`-${WAYBAR_SIGNAL}`, "waybar"], {
      stdio: "ignore",
    });

    child.on("error", () => {});
    child.unref();
  } catch {
    // Ignore: missing pkill or no local Waybar is not fatal for Pi lifecycle.
  }
}

function runDetached(command: string, args: string[]) {
  return new Promise<void>((resolve) => {
    try {
      const child = spawn(command, args, {
        stdio: "ignore",
      });

      child.on("error", () => resolve());
      child.on("exit", () => resolve());
    } catch {
      resolve();
    }
  });
}

async function writeWaybarState(state: PiWaybarState) {
  await mkdir(dirname(WAYBAR_STATE_FILE), { recursive: true });

  const tempFile = `${WAYBAR_STATE_FILE}.${process.pid}.tmp`;
  const payload = `${JSON.stringify({ state, updatedAt: new Date().toISOString() })}\n`;

  await writeFile(tempFile, payload, "utf8");
  await rename(tempFile, WAYBAR_STATE_FILE);

  signalWaybar();
}

export default function (pi: ExtensionAPI) {
  let active = false;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let pendingWaybarWrite = Promise.resolve();
  let pendingTmuxWrite = Promise.resolve();

  function setWaybarState(state: PiWaybarState) {
    pendingWaybarWrite = pendingWaybarWrite
      .catch(() => undefined)
      .then(async () => {
        try {
          await writeWaybarState(state);
        } catch (error) {
          console.error("[pi-terminal-signals-tmux] failed to update Waybar state", error);
        }
      });

    return pendingWaybarWrite;
  }

  function setTmuxPaneState(state: "active" | "done" | "idle") {
    const paneId = process.env.TMUX_PANE;
    if (!paneId) return Promise.resolve();

    pendingTmuxWrite = pendingTmuxWrite
      .catch(() => undefined)
      .then(async () => {
        try {
          await runDetached(TMUX_BADGE_SCRIPT, ["set-pane-state", paneId, state]);
        } catch (error) {
          console.error("[pi-terminal-signals-tmux] failed to update tmux pane state", error);
        }
      });

    return pendingTmuxWrite;
  }

  function clearIdleTimer() {
    if (!idleTimer) return;
    clearTimeout(idleTimer);
    idleTimer = undefined;
  }

  function scheduleIdle() {
    clearIdleTimer();
    idleTimer = setTimeout(() => {
      idleTimer = undefined;
      void setWaybarState("idle");
    }, DONE_TO_IDLE_MS);
  }

  function ensureStarted() {
    clearIdleTimer();

    if (!active) {
      active = true;
      startProgress();
    }

    void setWaybarState("active");
    void setTmuxPaneState("active");
  }

  function ensureStopped(showDone: boolean) {
    clearIdleTimer();

    if (active) {
      active = false;
      stopProgress();
      markCommandDone();
    }

    if (!showDone) {
      void setWaybarState("idle");
      void setTmuxPaneState("idle");
      return;
    }

    void setWaybarState("done");
    void setTmuxPaneState("done");
    scheduleIdle();
  }

  pi.on("agent_start", async (_event, _ctx: ExtensionContext) => {
    ensureStarted();
  });

  pi.on("agent_end", async (_event, _ctx: ExtensionContext) => {
    ensureStopped(true);
  });

  pi.on("session_shutdown", async (_event, _ctx: ExtensionContext) => {
    ensureStopped(active);
  });

  pi.on("session_switch", async (_event, _ctx: ExtensionContext) => {
    ensureStopped(active);
  });
}
