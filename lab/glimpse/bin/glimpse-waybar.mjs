#!/usr/bin/env node

import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, createConnection } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, supportsFollowCursor } from '../src/glimpse.mjs';

const __filename = fileURLToPath(import.meta.url);

const SOCKET_PATH = process.env.GLIMPSE_WAYBAR_SOCKET
  || join(process.env.XDG_RUNTIME_DIR || tmpdir(), 'glimpse-waybar.sock');
const STATE_FILE = process.env.GLIMPSE_WAYBAR_STATE_FILE
  || join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'glimpse', 'waybar-state.json');
const WAYBAR_SIGNAL = process.env.GLIMPSE_WAYBAR_SIGNAL ?? 'RTMIN+12';
const ICON = process.env.GLIMPSE_WAYBAR_ICON || '󰚩';

function usage() {
  console.log(`glimpseui-waybar — Waybar status item for Glimpse

Usage:
  glimpseui-waybar status      Print Waybar JSON
  glimpseui-waybar toggle      Show popup if hidden, close it if visible
  glimpseui-waybar show        Show popup
  glimpseui-waybar hide        Close popup

Environment:
  GLIMPSE_WAYBAR_SOCKET      Override daemon socket path
  GLIMPSE_WAYBAR_STATE_FILE  Override Waybar state file
  GLIMPSE_WAYBAR_SIGNAL      Waybar signal name, e.g. RTMIN+12 (empty disables)
  GLIMPSE_WAYBAR_ICON        Icon text for active state (default: ${ICON})`);
}

function signalWaybar() {
  if (!WAYBAR_SIGNAL) return;
  try {
    const child = spawn('pkill', [`-${WAYBAR_SIGNAL}`, 'waybar'], { stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } catch {}
}

function writeState(active) {
  mkdirSync(dirname(STATE_FILE), { recursive: true });
  const tmp = `${STATE_FILE}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify({ active, updatedAt: new Date().toISOString() }) + '\n', 'utf8');
  renameSync(tmp, STATE_FILE);
  signalWaybar();
}

function readState() {
  try {
    return JSON.parse(readFileSync(STATE_FILE, 'utf8'));
  } catch {
    return { active: false };
  }
}

function printStatus() {
  const state = readState();
  if (state.active) {
    console.log(JSON.stringify({
      text: ICON,
      class: 'active',
      tooltip: 'Glimpse popup\nClick to dismiss',
    }));
    return;
  }

  console.log(JSON.stringify({
    text: '',
    class: 'inactive',
    tooltip: 'Glimpse popup hidden',
  }));
}

function send(command) {
  return new Promise((resolve) => {
    const sock = createConnection(SOCKET_PATH);
    let settled = false;

    function done(value) {
      if (settled) return;
      settled = true;
      resolve(value);
    }

    sock.on('connect', () => {
      sock.end(JSON.stringify({ type: command }) + '\n');
      done(true);
    });
    sock.on('error', () => done(false));
    sock.setTimeout(300, () => {
      sock.destroy();
      done(false);
    });
  });
}

function buildPopupHTML() {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
* { box-sizing: border-box; }
body {
  margin: 0;
  background: transparent !important;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: rgba(255,255,255,0.94);
  overflow: hidden;
}
.panel {
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 16px;
  background: rgba(14, 18, 24, 0.82);
  border: 1px solid rgba(255,255,255,0.12);
  box-shadow: 0 18px 60px rgba(0,0,0,0.35);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}
.icon {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: rgba(255,255,255,0.08);
  font-size: 21px;
}
.title { font-size: 14px; font-weight: 700; line-height: 1.2; }
.subtitle { margin-top: 3px; font-size: 11px; color: rgba(255,255,255,0.62); }
.close {
  margin-left: auto;
  border: 0;
  border-radius: 10px;
  padding: 7px 9px;
  color: rgba(255,255,255,0.78);
  background: rgba(255,255,255,0.08);
  cursor: pointer;
}
.close:hover { background: rgba(255,255,255,0.14); color: white; }
</style>
</head>
<body>
  <div class="panel">
    <div class="icon">${ICON}</div>
    <div>
      <div class="title">Glimpse</div>
      <div class="subtitle">Waybar popup is active</div>
    </div>
    <button class="close" onclick="window.glimpse.close()">Dismiss</button>
  </div>
  <script>
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') window.glimpse.close();
    });
  </script>
</body>
</html>`;
}

function startDaemon() {
  const child = spawn(process.execPath, [__filename, 'serve'], {
    detached: true,
    stdio: 'ignore',
    env: process.env,
  });
  child.unref();
}

async function show() {
  if (await send('show')) {
    writeState(true);
    return;
  }

  startDaemon();
  writeState(true);
}

async function hide() {
  if (!(await send('close'))) {
    writeState(false);
  }
}

async function toggle() {
  if (await send('close')) return;
  startDaemon();
  writeState(true);
}

function serve() {
  rmSync(SOCKET_PATH, { force: true });
  mkdirSync(dirname(SOCKET_PATH), { recursive: true });

  let closing = false;
  let win = null;

  function cleanup() {
    if (closing) return;
    closing = true;
    writeState(false);
    try { server.close(); } catch {}
    rmSync(SOCKET_PATH, { force: true });
  }

  const server = createServer((socket) => {
    socket.setEncoding('utf8');
    socket.on('data', (chunk) => {
      for (const line of chunk.split('\n')) {
        if (!line.trim()) continue;
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (msg.type === 'close' || msg.type === 'hide' || msg.type === 'toggle') {
          win?.close();
        } else if (msg.type === 'show') {
          writeState(true);
        }
      }
    });
  });

  server.listen(SOCKET_PATH, () => {
    writeState(true);
  });

  const follow = supportsFollowCursor();
  win = open(buildPopupHTML(), {
    title: 'Glimpse',
    width: 270,
    height: 68,
    frameless: true,
    floating: true,
    transparent: true,
    followCursor: follow,
    cursorAnchor: 'top-right',
    cursorOffset: { x: 8, y: 10 },
  });

  win.on('ready', () => {
    writeState(true);
    if (follow) setTimeout(() => win.followCursor(false), 120);
  });
  win.on('closed', () => {
    cleanup();
    process.exit(0);
  });
  win.on('error', (err) => {
    console.error(`[glimpse-waybar] ${err.message}`);
    cleanup();
    process.exit(1);
  });

  process.on('SIGTERM', () => win?.close());
  process.on('SIGINT', () => win?.close());
  process.on('exit', cleanup);
}

const command = process.argv[2] || 'status';

switch (command) {
  case 'status':
    printStatus();
    break;
  case 'show':
    await show();
    break;
  case 'hide':
  case 'close':
    await hide();
    break;
  case 'toggle':
    await toggle();
    break;
  case 'serve':
    serve();
    break;
  case '--help':
  case '-h':
  case 'help':
    usage();
    break;
  default:
    console.error(`Unknown command: ${command}`);
    usage();
    process.exit(2);
}
