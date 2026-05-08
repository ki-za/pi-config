import assert from "node:assert/strict";
import test from "node:test";
import { Text, visibleWidth } from "@mariozechner/pi-tui";
import { normalizeToolDisplayConfig } from "../src/config-store.ts";
import { frameToolComponent } from "../src/tool-frame-renderer.ts";
import { DEFAULT_TOOL_DISPLAY_CONFIG, type ToolDisplayConfig } from "../src/types.ts";

const theme = {
	fg: (_color: string, value: string): string => value,
};

function configWithFrame(overrides: Partial<ToolDisplayConfig["toolFrame"]> = {}): ToolDisplayConfig {
	return normalizeToolDisplayConfig({
		...DEFAULT_TOOL_DISPLAY_CONFIG,
		toolFrame: {
			...DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame,
			enabled: true,
			...overrides,
		},
	});
}

function render(component: { render(width: number): string[] }, width = 80): string[] {
	return component.render(width).map((line) => line.trimEnd());
}

test("toolFrame normalization preserves older configs without toolFrame", () => {
	const config = normalizeToolDisplayConfig({ readOutputMode: "summary" });

	assert.equal(config.readOutputMode, "summary");
	assert.equal(config.toolFrame.enabled, false);
	assert.equal(config.toolFrame.categoryGlyphSets.inspect, "quiet-dot");
	assert.equal(config.toolFrame.backgroundMode, "none");
});

test("toolFrame normalization accepts known glyph settings and rejects unknown values", () => {
	const config = normalizeToolDisplayConfig({
		toolFrame: {
			enabled: true,
			defaultGlyphSet: "chevron",
			backgroundMode: "rail-only",
			density: "spacious",
			statusLine: "always",
			categoryGlyphSets: {
				inspect: "missing",
				write: "write-file",
				error: "top-corner-error",
			},
		},
	});

	assert.equal(config.toolFrame.enabled, true);
	assert.equal(config.toolFrame.defaultGlyphSet, "chevron");
	assert.equal(config.toolFrame.backgroundMode, "rail-only");
	assert.equal(config.toolFrame.density, "spacious");
	assert.equal(config.toolFrame.statusLine, "always");
	assert.equal(config.toolFrame.categoryGlyphSets.inspect, "quiet-dot");
	assert.equal(config.toolFrame.categoryGlyphSets.write, "write-file");
	assert.equal(config.toolFrame.categoryGlyphSets.error, "top-corner-error");
});

test("quiet-dot frames inspect tools with no decorative rows", () => {
	const config = configWithFrame();
	const title = frameToolComponent({
		component: new Text("read ~/.zshrc", 0, 0),
		slot: "title",
		toolName: "read",
		config,
		theme,
	});
	const result = frameToolComponent({
		component: new Text("42 lines", 0, 0),
		slot: "result",
		toolName: "read",
		config,
		theme,
	});

	assert.deepEqual(render(title), [" read ~/.zshrc"]);
	assert.deepEqual(render(result), ["· 42 lines"]);
});

test("edit/write/bash/error categories choose their configured thin glyphs", () => {
	const config = configWithFrame();

	assert.deepEqual(
		render(frameToolComponent({ component: new Text("edit file", 0, 0), slot: "title", toolName: "edit", config, theme })),
		[" edit file"],
	);
	assert.deepEqual(
		render(frameToolComponent({ component: new Text("+4 / -1", 0, 0), slot: "result", toolName: "edit", config, theme })),
		["│ +4 / -1"],
	);
	assert.deepEqual(
		render(frameToolComponent({ component: new Text("write config.json", 0, 0), slot: "title", toolName: "write", config, theme })),
		["󰽤 write config.json"],
	);
	assert.deepEqual(
		render(frameToolComponent({ component: new Text("18 lines", 0, 0), slot: "result", toolName: "write", config, theme })),
		["╰ 18 lines"],
	);
	assert.deepEqual(
		render(frameToolComponent({ component: new Text("bash npm test", 0, 0), slot: "title", toolName: "bash", config, theme, state: { isPartial: true } })),
		[" bash npm test"],
	);
	assert.deepEqual(
		render(frameToolComponent({ component: new Text("12 passed", 0, 0), slot: "result", toolName: "bash", config, theme })),
		["╰ 12 passed"],
	);
	assert.deepEqual(
		render(frameToolComponent({ component: new Text("failed: exit 1", 0, 0), slot: "result", toolName: "bash", config, theme, state: { isError: true } })),
		["│ failed: exit 1"],
	);
});

test("lat bash commands use the lat title icon", () => {
	const config = configWithFrame();
	const component = frameToolComponent({
		component: new Text("$ lat search rhythm", 0, 0),
		slot: "title",
		toolName: "bash",
		config,
		theme,
		state: { command: "lat search rhythm" },
	});

	assert.deepEqual(render(component), [" $ lat search rhythm"]);
});

test("titleIcon false keeps category title glyphs", () => {
	const config = configWithFrame({ titleIcon: false });
	const component = frameToolComponent({
		component: new Text("read ~/.zshrc", 0, 0),
		slot: "title",
		toolName: "read",
		config,
		theme,
	});

	assert.deepEqual(render(component), ["• read ~/.zshrc"]);
});

test("framed multi-line results use line-aware continuation prefixes", () => {
	const config = configWithFrame();
	const component = frameToolComponent({
		component: new Text("summary\npreview line 1\npreview line 2", 0, 0),
		slot: "result",
		toolName: "bash",
		config,
		theme,
	});

	assert.deepEqual(render(component), ["╰ summary", "│ preview line 1", "│ preview line 2"]);
});

test("backgroundMode none does not pad framed lines to full terminal width", () => {
	const config = configWithFrame({ backgroundMode: "none" });
	const component = frameToolComponent({
		component: new Text("short", 0, 0),
		slot: "title",
		toolName: "read",
		config,
		theme,
	});
	const [line] = render(component, 40);

	assert.equal(line, " short");
	assert.ok(visibleWidth(line) < 40);
});

test("long titles truncate instead of wrapping into extra tool rows", () => {
	const config = configWithFrame();
	const component = frameToolComponent({
		component: new Text("read ~/.local/share/mise/installs/node/25.0.0/lib/node_modules/@mariozechner/pi-coding-agent/dist/modes/interactive/components/custom-editor.js:1-220", 0, 0),
		slot: "title",
		toolName: "read",
		config,
		theme,
	});
	const lines = render(component, 72);

	assert.equal(lines.length, 1);
	assert.ok(visibleWidth(lines[0]) <= 72, `${visibleWidth(lines[0])} > 72: ${lines[0]}`);
	assert.match(lines[0], /^ read/);
});
