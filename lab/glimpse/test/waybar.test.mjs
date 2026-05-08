import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'glimpse-waybar-test-'));
const stateFile = join(tmp, 'state.json');
const env = {
  ...process.env,
  GLIMPSE_WAYBAR_STATE_FILE: stateFile,
  GLIMPSE_WAYBAR_SOCKET: join(tmp, 'glimpse.sock'),
  GLIMPSE_WAYBAR_SIGNAL: '',
};

function runStatus() {
  const result = spawnSync(process.execPath, ['bin/glimpse-waybar.mjs', 'status'], {
    env,
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

try {
  const inactive = runStatus();
  assert.equal(inactive.text, '');
  assert.equal(inactive.class, 'inactive');

  writeFileSync(stateFile, JSON.stringify({ active: true, updatedAt: new Date().toISOString() }) + '\n');
  const active = runStatus();
  assert.equal(active.text, '󰚩');
  assert.equal(active.class, 'active');
  assert.match(active.tooltip, /Glimpse popup/);

  const help = spawnSync(process.execPath, ['bin/glimpse-waybar.mjs', '--help'], {
    env,
    encoding: 'utf8',
  });
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /glimpseui-waybar/);

  console.log('waybar checks passed');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
