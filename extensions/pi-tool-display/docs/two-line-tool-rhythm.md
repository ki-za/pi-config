# Two-Line Tool Rhythm Proposal

This document describes a follow-on layout adjustment for `pi-tool-display` tool frames: remove blank separator rows between neighboring tool calls and give each tool call a minimum two-line shape so the existing glyph language can read clearly in normal use.

## Why This Follow-on Exists

The current frame plan already picks the right glyph families, but real tool traffic often renders as a single short line. In practice that means users mostly see the first glyph and then a blank separator before the next tool call. The result is compact enough, but the multi-line frame grammar from [[tool-frame-styles.md]] does not get enough room to speak.

This proposal shifts the density strategy:

- remove decorative blank lines between adjacent tool calls
- spend that reclaimed vertical space on a required second line for each tool call
- let the second line carry summary, state, or error meaning
- keep third and later lines reserved for real output, not decoration

## Core Layout Rule

Every rendered tool call should occupy a two-line minimum block when `toolFrame.enabled` is active.

```text
line 1: action/title
line 2: state/summary/result stub
line 3+: real preview/output only when needed
```

Neighboring tool calls should stack directly without an empty separator row.

```text
 read ~/.zshrc:1-40
╰ 40 lines
 grep /alias/ in ~/.zshrc
╰ 3 matches
```

This keeps the density roughly flat while giving the frame glyphs enough structure to read as a system instead of a set of isolated prefixes.

## Design Goals

### Visible Glyph Grammar

The original tool-frame document relies on title glyphs and second-line close or continuation glyphs working together. This proposal makes that interaction the default instead of the exception.

### Semantic Density

The second line must earn its space. It should communicate concrete information such as counts, status, truncation, or failure detail rather than generic filler like `completed`.

### Stable Rhythm Beside Thinking Blocks

Thinking blocks are often multi-line and expressive. Tool calls should feel equally intentional in the scrollback instead of looking like isolated one-line bullets separated by empty air.

### Blur-safe Compactness

This proposal still rejects big boxes and wide filled backgrounds. Density comes from predictable two-line grouping, not from decorative padding.

## User Stories

### Stream Grouping

As a Pi user reading a live stream of thinking and tool activity, I want adjacent tool calls to stack without blank separator rows so the tool area reads as one continuous sequence rather than fragmented islands.

### Two-line Legibility

As a Pi user scanning quickly, I want each tool call to have a predictable two-line minimum so the title glyph and second-line close or continuation glyph can work together even when the tool produced only a short result.

### Meaningful Summary Lines

As a Pi user trying to stay oriented, I want the second line to contain concrete status or summary information so the extra line improves understanding instead of behaving like decorative padding.

### Stable Pending Shape

As a Pi user watching a running tool, I want the pending state to reserve the same second-line slot that the completed state will later use so the layout does not jump around while the tool transitions from running to done.

### Clear Failure Readout

As a Pi user diagnosing a failed tool call, I want the second line to carry the first useful failure detail immediately so I can understand the error without opening a larger preview.

### Rich Thinking, Strong Tool Presence

As a Pi user who likes reading the model's thinking, I want tool calls to keep enough visual weight and internal structure that they still read clearly beside longer thought paragraphs.

## Two-line Shape by Category

These examples keep the glyph families already established in [[tool-frame-styles.md]] and only change the baseline rhythm.

### Inspect

```text
 read ~/.dotfiles/lat.md/extensions.md:1-220
╰ 220 lines

 grep /error|failed/ in src (**/*.ts) limit 60
╰ 14 matches

 ls . (limit 200)
╰ 13 entries
```

Use the second line for counts, ranges, truncation hints, or other compact scan-friendly summaries.

### Edit

```text
 edit ~/.zshrc
╰ +4 / -1
```

The edit shape already fits the two-line rhythm naturally.

### Write

```text
󰽤 write config.json
╰ 18 lines
```

The write close glyph remains useful, but it now appears consistently because the second line is always present.

### Bash Running

```text
 bash npm test
 running…
```

If partial output exists, it can begin on line three.

```text
 bash npm test
 streaming…
 PASS src/foo.test.ts
 PASS src/bar.test.ts
```

### Bash Completed

```text
╭ bash npm test
╰ 12 passed
```

Resolved bash calls keep the structural top shape: `╭` for the command header and `╰` for the shortest useful success summary. Detailed preview, if shown, starts after that.

### Error

```text
╭ bash npm test
│ failed: exit 1
```

Bash failures stay in the same structural family: `╭` for the command header and `│` for the first useful failure detail on line two.

## Summary Line Content Rules

The second line should prefer high-signal, low-width content.

Good examples:

- `╰ 220 lines`
- `╰ 3 matches`
- `╰ 14 entries`
- `╰ +4 / -1`
- `╰ 18 lines`
- ` running…`
- `╰ 12 passed`
- `│ failed: exit 1`

Bad examples:

- `╰ completed`
- `╰ success`
- `╰ tool finished`
- `│ operation failed`

If the renderer cannot produce a specific summary, it should fall back to the most concrete available fact: a count, a path outcome, a live-state marker, or the first error line.

## Interaction Rules

### No Decorative Spacer Rows

When two tool calls are adjacent, the renderer should not insert an empty line between them just for breathing room.

### Real Output Starts on Line Three

Long previews are still allowed, but only after the fixed two-line header block has done its job.

### Stable State Slot

The second line should exist during pending, success, and failure states. The content can change, but the slot should stay stable.

### Keep Existing Glyph Families

This proposal does not replace the approved glyph sets. It changes the layout contract so those title glyphs and shared second-line shapes can be seen in their intended two-line forms more often.

## Non-goals

This proposal does not aim to:

- add extra decorative rows above or below a tool call
- replace the approved glyph families with a new icon system
- force long previews for tools that have no useful extra output
- solve every narrow-terminal edge case in the first pass

## Implementation Notes

A practical implementation needs a small native spacing patch plus renderer changes that make the two-line rhythm explicit.

```text
two-line rhythm work
├─ patch Pi's tool row shell to stop adding decorative vertical padding
├─ make frame rendering distinguish line-two summaries from line-three previews
├─ resolve title glyphs by tool/state, not only by broad category
├─ guarantee a concrete second line for each framed built-in tool
└─ tighten summary text so the frame carries the shape and the text carries facts
```

### Surgical File Checklist

Keep the first implementation pass narrow and reversible.

#### `src/tool-execution-native.ts`

Add a small native patch around Pi's `ToolExecutionComponent` so framed tool rows are not separated by shell padding.

- Import `ToolExecutionComponent` from `@mariozechner/pi-coding-agent`.
- Patch only when `toolFrame.enabled` is true.
- Remove or suppress the leading `Spacer(1)` that appears before each tool row.
- Set the internal content box `paddingY` to `0` for framed tools.
- Keep `paddingX` unchanged in the first pass unless the left inset proves visually wrong.
- Re-apply the patch on startup/session events the same way native user-message rendering does.

#### `src/index.ts`

Register the native tool-row patch beside the existing display hooks.

- Add `registerNativeToolExecutionLayout(pi, getEffectiveConfig)` after config setup.
- Include `toolFrame` changes in reload warnings, as the file already does.
- Avoid changing unrelated extension startup behavior.

#### `src/tool-frame-renderer.ts`

Extend frame rendering from a two-slot prefix model into a line-aware model.

- Replace `titlePrefix` / `resultPrefix` with title, result-first, and result-continuation prefixes.
- Use the result-first prefix on the first rendered result line.
- Use the continuation prefix on line three and later when preview output exists.
- Keep bash running on `` for every visible line.
- Keep bash completed on `╭` title and `╰` success summary.
- Keep bash errors on `╭` title and `│` failure detail.

#### `src/tool-overrides.ts`

Make the built-in renderers produce useful line-two content.

- `read`: line two should be a compact count such as `220 lines`.
- `grep`: line two should be a compact count such as `14 matches`.
- `find`: line two should be a compact count such as `8 results`.
- `ls`: line two should be a compact count such as `13 entries`.
- `edit`: line two should be a compact diff summary such as `+4 / -1`.
- `write`: line two should be a compact write summary such as `18 lines`.
- `bash`: keep running/completed/error behavior in the structural bash family.
- Remove old result prose such as `↳ loaded`, `returned`, and `command failed` when the frame already supplies the visual role.

#### `src/types.ts` and `src/config-store.ts`

Avoid a large public config migration in the first pass unless the renderer cannot express the design internally.

- Prefer internal tool-aware defaults for `read`, `grep`, `find`, `ls`, `edit`, `write`, and `bash`.
- Keep existing `categoryGlyphSets` accepted for compatibility.
- Only add a new config field if users need to override per-tool title glyphs immediately.

#### `config/config.example.json`

Make the example config exercise the two-line rhythm.

- Prefer summary/count modes when `toolFrame.enabled` is true.
- Consider enabling bash ownership in the example if bash should demonstrate the structural family.
- Keep bash conservative only if local runtime behavior still makes shell override risky.

#### Tests

Update tests around the new visual contract rather than the old one-line summaries.

- `tests/tool-frame-renderer.test.ts`: cover tool-aware title glyphs, `╰` line-two summaries, `│` continuations, and bash completed/error routing.
- `tests/tool-overrides-config.test.ts`: update expected summaries from `↳ loaded/returned` prose to compact facts.
- Add focused coverage for the native tool-row spacing patch if the patch has testable prototype behavior.

### Implementation Order

Do the work in dependency order so each step is easy to verify.

```text
implementation order
├─ 1. patch tool row spacing
├─ 2. add line-aware frame prefixes
├─ 3. add tool-aware default title glyphs
├─ 4. guarantee second-line summaries for framed tools
├─ 5. tighten summary strings
├─ 6. update config example
└─ 7. update tests
```

The summary-generation logic should stay tool-aware but boring: each built-in renderer should produce tight line-two text without ad hoc formatter drift.

## Open Questions

- Should the two-line minimum apply only when `toolFrame.enabled` is true, or also to some compact non-frame modes?
- Should line-two summaries include expand hints such as `Ctrl+O to expand` only when extra preview lines are hidden?
- Should adjacent thinking blocks still keep their current spacing when the tool stack becomes denser?
