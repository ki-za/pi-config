# Tool Frame Styles Implementation Plan

This document describes a viable implementation for configurable, blur-safe tool-call framing in `pi-tool-display`. A follow-on layout proposal in [[two-line-tool-rhythm.md]] describes how the same glyph families can read more clearly when tool calls reserve a two-line minimum block and drop blank separator rows between adjacent calls.

## Goal

Replace full rectangular tool backgrounds with configurable lightweight frames that keep tool calls readable in blurred terminals such as Ghostty.

The current default Pi shell paints a full-width rectangular background behind tool calls. Under terminal blur/transparency that rectangle reads as a heavy square slab, even if the border glyphs are rounded. The new frame system should prefer rails, corner caps, title pills, and status lines over full block backgrounds.

## User Story

As a Pi user with a blurred terminal, I want tool calls and results to render with compact, configurable frame styles so the UI stays readable without square background artifacts or wasted vertical rows.

## Configuration Contract

Add these settings to the existing `pi-tool-display` `config.json` shape.

```json
{
  "toolFrame": {
    "enabled": true,
    "defaultGlyphSet": "quiet-dot",
    "backgroundMode": "none",
    "density": "compact",
    "statusLine": "auto",
    "titleIcon": true,
    "categoryGlyphSets": {
      "inspect": "quiet-dot",
      "edit": "edit-quote",
      "write": "write-file",
      "executeRunning": "chevron",
      "executeCompleted": "bash-compact",
      "error": "top-corner-error"
    }
  }
}
```

### Fields

`toolFrame.enabled` controls whether the extension owns the visual shell around tool call/result renderers.

`toolFrame.defaultGlyphSet` chooses the fallback glyph grammar when a tool category does not provide a more specific mapping.

`toolFrame.categoryGlyphSets` maps tool category and state to glyph sets. Start with category defaults instead of exact per-tool config, then add exact tool overrides later only if the categories prove too coarse.

Initial category routing:

- `inspect`: `read`, `ls`, `grep`, and `find`.
- `edit`: `edit` patch-style file changes.
- `write`: `write` create/replace file changes.
- `executeRunning`: `bash` while pending or streaming output.
- `executeCompleted`: `bash` after a successful collapsed result.
- `error`: any failed tool result, overriding the normal category.

Glyph sets should be thin and compact:

- `quiet-dot`: quiet inspection marker using `•` for the title and `·` for content.
- `edit-quote`: edit marker using `` for the title and `│` for content.
- `write-file`: write marker using `` for the title and `╰` for the result summary.
- `chevron`: running command marker using `` for all visible lines.
- `bash-compact`: completed command marker using `╭` for the command and `╰` for the result summary.
- `top-corner-error`: failure marker using `╭` for the tool title and `│` for error detail lines.
- `none`: preserve existing compact text renderers without extra frame glyphs.

Avoid thick rails such as `▌` and `┃` in the default set. They add visual weight without adding information.

`toolFrame.backgroundMode` chooses where background color is allowed:

- `none`: no filled background, safest for Ghostty blur.
- `title-only`: apply subtle background only to the title segment.
- `rail-only`: color the rail glyphs, not the content cells.
- `content-subtle`: apply background only behind rendered content text, not across terminal width.

Do not make `full` a default option. If added for compatibility, document it as legacy/boxed behavior because it recreates the blur problem.

`toolFrame.density` controls padding:

- `compact`: no blank top/bottom rows.
- `normal`: one blank separator only where a renderer already needs it.
- `spacious`: reserved for future readable/deck surfaces, not tool calls by default.

`toolFrame.statusLine` controls bottom summaries:

- `none`: never add a status row.
- `auto`: add a status row only when it carries information not already visible.
- `always`: always add a bottom status row when a result is present.

Vertical density is a primary goal. Do not add a top, bottom, or status row for decoration.

`toolFrame.titleIcon` enables small tool icons in title lines when the current terminal font supports them.

## Initial Glyph Sets

### Quiet Dot

Quiet dot is the recommended inspection default because it costs no extra vertical rows and keeps common read/search tools visually light.

```text
• read ~/.zshrc
· 42 lines
```

### Edit Quote

Edit quote marks patch-style file edits without requiring a closing row.

```text
 edit ~/.zshrc
│ +4 / -1
```

Use this for `edit` unless a result needs a more specific error state.

### Write File

Write file marks create/replace operations and closes the two-line summary.

```text
 write config.json
╰ 18 lines
```

Use this for `write` unless a result needs a more specific error state.

### Chevron

Chevron marks running command output and communicates motion without a box.

```text
 bash npm test
 running…
 streaming output…
```

Use this while `bash` is pending or streaming.

### Bash Compact

Bash compact gives completed shell commands a two-line command/result shape.

```text
╭ bash npm test
╰ 12 passed
```

Do not add a middle rail or bottom status row unless real output or a useful summary needs it.

### Top Corner Error

Top corner error keeps failures scannable without a heavy rail or decorative bottom cap.

```text
╭ bash npm test
│ failed: exit 1
```

If a short error label is the only useful summary, render it as content, not as an extra closing row.

## Title Pill for Markdown-like Surfaces

The same framing primitives should support readable blocks and future markdown-title surfaces, but this document scopes implementation to `pi-tool-display` first.

Target shape:

```text
• 󰦨 Decision
· Use thin glyph rendering for tool calls.
· Avoid rectangular backgrounds under terminal blur.
```

Keep this as a reusable glyph-set frame renderer rather than a tool-specific string helper, so `pi-readable-blocks` or a future `pi-ui-tweaks` package can adopt it later.

## Thin Glyph Routing Plan

Use compact, tool-category-aware glyph sets so common tool calls stay visually distinct without heavy rails, full boxes, or decorative vertical cost.

### Category Mapping

```text
tool frame routing
├─ inspect
│  ├─ tools: read, ls, grep, find
│  ├─ glyphs: • title / · content
│  └─ example:
│     • read ~/.zshrc
│     · 42 lines
├─ edit
│  ├─ tool: edit
│  ├─ glyphs:  title / │ content
│  └─ example:
│      edit ~/.zshrc
│     │ +4 / -1
├─ write
│  ├─ tool: write
│  ├─ glyphs:  title / ╰ result
│  └─ example:
│      write config.json
│     ╰ 18 lines
├─ bash.running
│  ├─ tool: bash with partial/streaming result
│  ├─ glyphs:  for every visible line
│  └─ example:
│      bash npm test
│      running…
├─ bash.completed
│  ├─ tool: bash after successful completion
│  ├─ glyphs: ╭ title / ╰ summary
│  └─ example:
│     ╭ bash npm test
│     ╰ 12 passed
└─ error
   ├─ tools: any failed tool
   ├─ glyphs: ╭ title / │ error detail
   └─ example:
      ╭ bash npm test
      │ failed: exit 1
```

### Glyph Rules

Keep the default set thin and vertically cheap.

- Prefer `•`, `·`, `│`, `╭`, `╰`, ``, ``, and ``.
- Avoid thick rails such as `┃` and `▌` in the default preset.
- Avoid powerline caps and bracket cards; they add decorative weight without improving scan speed.
- Do not add a closing row for edit by default. Write may use `╰` for its real result summary. A status line must carry new information.
- For errors, use the top corner plus thin detail rail. Do not add a bottom `╰ error` row unless the renderer has no other clear error detail.

### Config Shape Addition

Keep the public config category-based first, with optional exact overrides later only if needed.

```json
{
  "toolFrame": {
    "enabled": true,
    "density": "compact",
    "defaultGlyphSet": "quiet-dot",
    "categoryGlyphSets": {
      "inspect": "quiet-dot",
      "edit": "edit-quote",
      "write": "write-file",
      "executeRunning": "chevron",
      "executeCompleted": "bash-compact",
      "error": "top-corner-error"
    }
  }
}
```

The implementation can derive categories internally from tool name plus render state, then choose one glyph set. Treat `toolFrame` config changes as reload-required instead of relying on live JSON reads.

### Implementation Investigation

The Pi extension API supports `renderShell: "self"` on `registerTool()` definitions, which disables the default boxed `ToolExecutionComponent` shell and lets this extension own the outer frame. `pi-tool-display` already re-registers the built-in tools and every owned renderer currently returns `Text`, so the first implementation can be a small string-line wrapper rather than a broad TUI component rewrite.

Recommended first slice:

1. Add frame types and normalized config in `src/types.ts` and `src/config-store.ts`.
2. Add `src/tool-frame-renderer.ts` with pure helpers that render prefixed lines from `{ title, result, glyphSet, state }`.
3. In `src/tool-overrides.ts`, set `renderShell: "self"` only when `toolFrame.enabled` is true for that tool registration. Treat all `toolFrame` config changes as `/reload`-required for consistent registration and visual behavior.
4. Keep existing semantic renderers intact by extracting title/result strings, wrapping them at the registration boundary, and returning a small `ToolFrameComponent`.
5. Use `context.isPartial`, `options.isPartial`, and `isToolError(result, context)` to route to `bash.running`, `bash.completed`, or `error` glyph sets.
6. Clamp rendered width inside the frame helper by rendering child text with the available content width, then prefixing each line. Never pad to terminal width for background fill.

This keeps implementation reversible: disabling `toolFrame.enabled` should preserve the current compact renderers and default Pi shell behavior.

## Implementation Shape

Add a small frame-rendering module inside `pi-tool-display` rather than patching Pi internals.

```text
src/
├─ tool-frame-types.ts
├─ tool-frame-renderer.ts
├─ tool-frame-component.ts
└─ tool-overrides.ts
```

### Domain-ish Types

`tool-frame-types.ts` should define literal unions and normalized defaults:

```ts
export const TOOL_FRAME_GLYPH_SETS = [
  "none",
  "quiet-dot",
  "edit-quote",
  "write-file",
  "chevron",
  "bash-compact",
  "top-corner-error",
] as const;
export const TOOL_FRAME_CATEGORIES = [
  "inspect",
  "edit",
  "write",
  "executeRunning",
  "executeCompleted",
  "error",
] as const;
export const TOOL_FRAME_BACKGROUND_MODES = ["none", "title-only", "rail-only", "content-subtle"] as const;
export const TOOL_FRAME_DENSITIES = ["compact", "normal", "spacious"] as const;
export const TOOL_FRAME_STATUS_LINES = ["none", "auto", "always"] as const;
```

Extend `ToolDisplayConfig` with a `toolFrame` object and normalize missing values for backward compatibility.

### Frame Component

`tool-frame-component.ts` should expose a component that accepts already-rendered child components for title/result content.

```ts
interface ToolFrameComponentOptions {
  title: Component;
  result?: Component;
  status?: string;
  category: ToolFrameCategory;
  state: "pending" | "success" | "error";
  glyphSet: ToolFrameGlyphSet;
  backgroundMode: ToolFrameBackgroundMode;
  density: ToolFrameDensity;
}
```

The component should render child lines, prefix them with the selected glyph set, and clamp to the available width. It should not fill unused columns with background color.

Represent each glyph set as a small grammar rather than hardcoded renderer branches:

```ts
interface ToolFrameGlyphSetDefinition {
  firstLinePrefix: string;
  middleLinePrefix: string;
  finalLinePrefix?: string;
  useFinalPrefixForTwoLineResult?: boolean;
}
```

`bash-compact` uses `firstLinePrefix: "╭"` and `finalLinePrefix: "╰"` for the two-line collapsed command/result case. `top-corner-error` uses `firstLinePrefix: "╭"` and `middleLinePrefix: "│"` with no decorative closing row.

### Tool Override Integration

For owned built-in tools, set `renderShell: "self"` when `toolFrame.enabled` is true.

Each existing `renderCall` and `renderResult` can remain focused on semantic content. Wrap those components at the tool registration boundary instead of duplicating frame glyphs inside every renderer.

Preferred integration shape:

```text
tool renderer
├─ builds title component
├─ builds result component
└─ passes both to shared frame component
```

Avoid monkey-patching `ToolExecutionComponent`; that would be more fragile than replacing shells for tools the extension already owns.

## Backward Compatibility

Default behavior should remain visually close unless the config enables frames.

Recommended rollout:

1. Add config fields with defaults.
2. Keep existing renderers working when `toolFrame.enabled === false`.
3. Enable `toolFrame` in the local `config.json` only after manual visual testing.
4. Add tests for normalization and frame line rendering.

## Tests

Add focused tests rather than snapshotting the entire Pi UI.

- Config normalization preserves older config files without `toolFrame`.
- `quiet-dot` renders `•` on title lines and `·` on content lines with no top/bottom border rows.
- `edit-quote` renders `` on title lines and `│` on content lines with no required closing row.
- `write-file` renders `` on title lines and `╰` on the write result summary.
- `chevron` renders `` for running command lines.
- `bash-compact` renders `╭` for the command and `╰` for the collapsed success summary.
- `top-corner-error` renders `╭` for the tool title and `│` for error details, with no decorative bottom cap.
- `backgroundMode: none` never pads a line to full terminal width for background fill.
- Long title/result lines truncate or wrap without exceeding render width.

## Can Open Later

A later `pi-ui-tweaks` package can extract this frame module and combine tool display, readable blocks, user message boxes, and deck cards under one configurable UI-tweaks extension.

Keep that as a follow-up extraction, not a prerequisite. The immediate implementation should improve `pi-tool-display` without creating extension-loading conflicts or renaming active packages mid-change.
