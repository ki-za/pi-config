import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const DEFAULT_PATH = join(homedir(), '.config/omarchy/current/theme/hyprland.conf');

const FALLBACK = {
  background: '#2d353b',
  foreground: '#d3c6aa',
  border: '#4d494b',
  accent: '#4d494b',
};

export function readOmarchyHyprlandTheme(path = DEFAULT_PATH) {
  try {
    return parseHyprlandColors(readFileSync(path, 'utf8'));
  } catch {
    return buildTerminalPalette(FALLBACK);
  }
}

export function parseHyprlandColors(source) {
  const vars = {};
  const direct = {};

  for (const line of source.split(/\r?\n/)) {
    const clean = line.replace(/#.*/, '').trim();
    if (!clean) continue;

    const varMatch = clean.match(/^\$([A-Za-z0-9_]+)\s*=\s*(.+)$/);
    if (varMatch) {
      vars[varMatch[1]] = parseColor(varMatch[2], vars);
      continue;
    }

    const settingMatch = clean.match(/^([A-Za-z0-9_.:-]+)\s*=\s*(.+)$/);
    if (settingMatch) direct[settingMatch[1]] = parseColor(settingMatch[2], vars);

    const colorMatch = clean.match(/^([A-Za-z0-9_.:-]+)\s*=\s*(.+)$/);
    if (colorMatch) {
      const key = colorMatch[1].replace(/^\$/, '');
      const color = parseColor(colorMatch[2], vars);
      if (color) vars[key] = color;
    }
  }

  const activeBorder = direct['col.active_border'] ?? direct['group.col.border_active'] ?? vars.activeBorderColor;
  const background = vars.background ?? vars.backgroundColor ?? vars.bg ?? FALLBACK.background;
  const foreground = vars.foreground ?? vars.foregroundColor ?? vars.fg ?? FALLBACK.foreground;
  const border = activeBorder ?? vars.border ?? FALLBACK.border;
  const accent = vars.accent ?? vars.accentColor ?? activeBorder ?? FALLBACK.accent;

  return buildTerminalPalette({ background, foreground, border, accent });
}

export function buildTerminalPalette(base = {}) {
  const background = normalizeHex(base.background) ?? FALLBACK.background;
  const foreground = normalizeHex(base.foreground) ?? FALLBACK.foreground;
  const border = normalizeHex(base.border) ?? FALLBACK.border;
  const accent = normalizeHex(base.accent) ?? border;

  return {
    background,
    foreground,
    border,
    accent,
    cursor: accent,
    selection: withAlpha(accent, 0.35),
    black: shade(background, -0.08),
    red: '#e67e80',
    green: '#a7c080',
    yellow: '#dbbc7f',
    blue: '#7fbbb3',
    magenta: '#d699b6',
    cyan: '#83c092',
    white: foreground,
    brightBlack: shade(foreground, -0.45),
    brightRed: '#f85552',
    brightGreen: '#8da101',
    brightYellow: '#dfa000',
    brightBlue: '#3a94c5',
    brightMagenta: '#df69ba',
    brightCyan: '#35a77c',
    brightWhite: shade(foreground, 0.16),
  };
}

export function omarchyThemeCSS(theme = readOmarchyHyprlandTheme()) {
  const entries = {
    'term-bg': theme.background,
    'term-fg': theme.foreground,
    'term-border': theme.border,
    'term-accent': theme.accent,
    'term-cursor': theme.cursor,
    'term-selection': theme.selection,
    'term-black': theme.black,
    'term-red': theme.red,
    'term-green': theme.green,
    'term-yellow': theme.yellow,
    'term-blue': theme.blue,
    'term-magenta': theme.magenta,
    'term-cyan': theme.cyan,
    'term-white': theme.white,
    'term-bright-black': theme.brightBlack,
    'term-bright-red': theme.brightRed,
    'term-bright-green': theme.brightGreen,
    'term-bright-yellow': theme.brightYellow,
    'term-bright-blue': theme.brightBlue,
    'term-bright-magenta': theme.brightMagenta,
    'term-bright-cyan': theme.brightCyan,
    'term-bright-white': theme.brightWhite,
  };
  return ':root{\n' + Object.entries(entries).map(([k, v]) => `  --${k}: ${v};`).join('\n') + '\n}';
}

export function omarchyTuiCSS(theme = readOmarchyHyprlandTheme()) {
  return `${omarchyThemeCSS(theme)}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  min-height: 100vh;
  background: var(--term-bg);
  color: var(--term-fg);
  font-family: Gintronic, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 16px;
  line-height: 1.45;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
.glimpse-tui {
  background: color-mix(in srgb, var(--term-bg) 86%, transparent);
  border: 1px solid var(--term-border);
  border-radius: 10px;
  box-shadow: 0 14px 40px color-mix(in srgb, var(--term-black) 58%, transparent);
  color: var(--term-fg);
  margin: 0;
  min-height: 100vh;
  padding: 14px 16px;
}
.glimpse-tui button,
.glimpse-tui .button {
  background: color-mix(in srgb, var(--term-accent) 72%, var(--term-bg));
  border: 1px solid var(--term-border);
  border-radius: 6px;
  color: var(--term-fg);
  font: inherit;
  font-weight: 700;
  padding: 6px 10px;
}
.glimpse-tui .muted { color: var(--term-bright-black); }
.glimpse-tui .accent { color: var(--term-accent); }
`;
}

function parseColor(value, vars) {
  const trimmed = value.trim();
  if (trimmed.startsWith('$')) return vars[trimmed.slice(1)];
  const rgb = trimmed.match(/^rgba?\(([0-9a-fA-F]{6,8})\)$/);
  if (rgb) return '#' + rgb[1].slice(0, 6).toLowerCase();
  return normalizeHex(trimmed);
}

function normalizeHex(value) {
  if (typeof value !== 'string') return null;
  const hex = value.trim().match(/^#?([0-9a-fA-F]{6})$/);
  return hex ? '#' + hex[1].toLowerCase() : null;
}

function withAlpha(hex, alpha) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function shade(hex, amount) {
  const [r, g, b] = rgb(hex).map((v) => {
    const target = amount >= 0 ? 255 : 0;
    return Math.round(v + (target - v) * Math.abs(amount));
  });
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function rgb(hex) {
  const normalized = normalizeHex(hex) ?? FALLBACK.background;
  return [1, 3, 5].map((i) => parseInt(normalized.slice(i, i + 2), 16));
}
