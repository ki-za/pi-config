import assert from "node:assert/strict";
import test from "node:test";
import {
	createBashTool,
	createEditTool,
	createFindTool,
	createGrepTool,
	createLsTool,
	createReadTool,
	createWriteTool,
	type ExtensionAPI,
} from "@mariozechner/pi-coding-agent";
import { registerToolDisplayOverrides } from "../src/tool-overrides.ts";
import { DEFAULT_TOOL_DISPLAY_CONFIG, type ToolDisplayConfig } from "../src/types.ts";
import type { Component } from "@mariozechner/pi-tui";

interface RegisteredToolLike {
	name: string;
	description: string;
	parameters: unknown;
	renderShell?: "default" | "self";
	renderResult?: (
		result: { content: Array<{ type: "text"; text: string }>; details?: unknown },
		options: { expanded: boolean; isPartial: boolean },
		theme: { fg(color: string, text: string): string; bold(text: string): string },
		context: { state: Record<string, unknown>; isPartial: boolean },
	) => Component;
	promptSnippet?: string;
	promptGuidelines?: string[];
}

function createExtensionApiStub(): {
	api: ExtensionAPI;
	registeredTools: RegisteredToolLike[];
} {
	const registeredTools: RegisteredToolLike[] = [];
	const api = {
		registerTool(tool: RegisteredToolLike): void {
			registeredTools.push(tool);
		},
		on(): void {
			// No-op for tests.
		},
	} as unknown as ExtensionAPI;

	return { api, registeredTools };
}

function buildConfig(overrides: Partial<ToolDisplayConfig>): ToolDisplayConfig {
	return {
		...DEFAULT_TOOL_DISPLAY_CONFIG,
		...overrides,
		registerToolOverrides: {
			...DEFAULT_TOOL_DISPLAY_CONFIG.registerToolOverrides,
			...overrides.registerToolOverrides,
		},
		toolFrame: {
			...DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame,
			...overrides.toolFrame,
			categoryGlyphSets: {
				...DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame.categoryGlyphSets,
				...overrides.toolFrame?.categoryGlyphSets,
			},
		},
	};
}

test("registerToolDisplayOverrides copies built-in prompt metadata onto overridden tools", () => {
	const { api, registeredTools } = createExtensionApiStub();

	registerToolDisplayOverrides(api, () => DEFAULT_TOOL_DISPLAY_CONFIG);

	assert.equal(registeredTools.length, 7);

	const byName = new Map(registeredTools.map((tool) => [tool.name, tool]));
	const cwd = process.cwd();
	const builtInTools = {
		read: createReadTool(cwd),
		grep: createGrepTool(cwd),
		find: createFindTool(cwd),
		ls: createLsTool(cwd),
		bash: createBashTool(cwd),
		edit: createEditTool(cwd),
		write: createWriteTool(cwd),
	};

	for (const [name, builtInTool] of Object.entries(builtInTools)) {
		const registeredTool = byName.get(name);
		assert.ok(registeredTool, `expected '${name}' to be registered`);
		assert.equal(registeredTool.promptSnippet, builtInTool.promptSnippet);
	}

	assert.deepEqual(byName.get("read")?.promptGuidelines, builtInTools.read.promptGuidelines);
	assert.deepEqual(byName.get("edit")?.promptGuidelines, builtInTools.edit.promptGuidelines);
	assert.deepEqual(byName.get("write")?.promptGuidelines, builtInTools.write.promptGuidelines);
	assert.equal(byName.get("grep")?.promptGuidelines, undefined);
	assert.equal(byName.get("find")?.promptGuidelines, undefined);
	assert.equal(byName.get("ls")?.promptGuidelines, undefined);
	assert.equal(byName.get("bash")?.promptGuidelines, undefined);
});

test("registerToolDisplayOverrides uses the default shell when toolFrame is disabled", () => {
	const { api, registeredTools } = createExtensionApiStub();

	registerToolDisplayOverrides(api, () => DEFAULT_TOOL_DISPLAY_CONFIG);

	assert.ok(registeredTools.every((tool) => tool.renderShell === "default"));
});

test("registerToolDisplayOverrides uses self shell when toolFrame is enabled", () => {
	const { api, registeredTools } = createExtensionApiStub();
	const config = buildConfig({ toolFrame: { ...DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame, enabled: true } });

	registerToolDisplayOverrides(api, () => config);

	assert.ok(registeredTools.every((tool) => tool.renderShell === "self"));
});

test("registerToolDisplayOverrides clones built-in parameter schemas so Pi TUI keeps extension renderers active", () => {
	const { api, registeredTools } = createExtensionApiStub();

	registerToolDisplayOverrides(api, () => DEFAULT_TOOL_DISPLAY_CONFIG);

	const byName = new Map(registeredTools.map((tool) => [tool.name, tool]));
	const cwd = process.cwd();
	const builtInTools = {
		read: createReadTool(cwd),
		grep: createGrepTool(cwd),
		find: createFindTool(cwd),
		ls: createLsTool(cwd),
		bash: createBashTool(cwd),
		edit: createEditTool(cwd),
		write: createWriteTool(cwd),
	};

	for (const [name, builtInTool] of Object.entries(builtInTools)) {
		const registeredTool = byName.get(name);
		assert.ok(registeredTool, `expected '${name}' to be registered`);
		assert.notEqual(
			registeredTool.parameters,
			builtInTool.parameters,
			`expected '${name}' to use a cloned parameter object`,
		);
		assert.deepEqual(registeredTool.parameters, builtInTool.parameters);
	}
});

test("completed collapsed results keep the partial result height so the prompt does not jump upward", () => {
	const { api, registeredTools } = createExtensionApiStub();
	const config = buildConfig({
		bashOutputMode: "summary",
		toolFrame: { ...DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame, enabled: true },
	});

	registerToolDisplayOverrides(api, () => config);

	const bashTool = registeredTools.find((tool) => tool.name === "bash");
	assert.ok(bashTool?.renderResult);

	const theme = {
		fg: (_color: string, text: string): string => text,
		bold: (text: string): string => text,
	};
	const context = { state: {}, isPartial: true };
	const partial = bashTool.renderResult(
		{ content: [{ type: "text", text: "one\ntwo\nthree" }] },
		{ expanded: false, isPartial: true },
		theme,
		context,
	).render(80);
	const completed = bashTool.renderResult(
		{ content: [{ type: "text", text: "done" }] },
		{ expanded: false, isPartial: false },
		theme,
		{ ...context, isPartial: false },
	).render(80);

	assert.equal(partial.length, 3);
	assert.equal(completed.length, 3);
	assert.deepEqual(completed.slice(1), ["", ""]);
});
