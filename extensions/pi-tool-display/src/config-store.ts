import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
	BUILT_IN_TOOL_OVERRIDE_NAMES,
	BASH_OUTPUT_MODES,
	DEFAULT_TOOL_DISPLAY_CONFIG,
	type ConfigLoadResult,
	type ConfigSaveResult,
	DIFF_VIEW_MODES,
	MCP_OUTPUT_MODES,
	READ_OUTPUT_MODES,
	SEARCH_OUTPUT_MODES,
	TOOL_FRAME_BACKGROUND_MODES,
	TOOL_FRAME_CATEGORIES,
	TOOL_FRAME_DENSITIES,
	TOOL_FRAME_GLYPH_SETS,
	TOOL_FRAME_STATUS_LINES,
	type ToolDisplayConfig,
	type ToolFrameCategoryGlyphSets,
	type ToolFrameConfig,
	type ToolOverrideOwnership,
} from "./types.js";

const CONFIG_DIR = join(homedir(), ".pi", "agent", "extensions", "pi-tool-display");
const CONFIG_FILE = join(CONFIG_DIR, "config.json");

interface LegacyToolDisplayConfigSource extends Partial<ToolDisplayConfig> {
	registerReadToolOverride?: unknown;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
	if (typeof value !== "number" || Number.isNaN(value)) {
		return fallback;
	}
	const rounded = Math.floor(value);
	if (rounded < min) return min;
	if (rounded > max) return max;
	return rounded;
}

function toBoolean(value: unknown, fallback: boolean): boolean {
	return typeof value === "boolean" ? value : fallback;
}

function toRecord(value: unknown): Record<string, unknown> {
	if (!value || typeof value !== "object" || Array.isArray(value)) {
		return {};
	}
	return value as Record<string, unknown>;
}

function toReadOutputMode(value: unknown): ToolDisplayConfig["readOutputMode"] {
	return READ_OUTPUT_MODES.includes(value as ToolDisplayConfig["readOutputMode"])
		? (value as ToolDisplayConfig["readOutputMode"])
		: DEFAULT_TOOL_DISPLAY_CONFIG.readOutputMode;
}

function toSearchOutputMode(value: unknown): ToolDisplayConfig["searchOutputMode"] {
	return SEARCH_OUTPUT_MODES.includes(value as ToolDisplayConfig["searchOutputMode"])
		? (value as ToolDisplayConfig["searchOutputMode"])
		: DEFAULT_TOOL_DISPLAY_CONFIG.searchOutputMode;
}

function toMcpOutputMode(value: unknown): ToolDisplayConfig["mcpOutputMode"] {
	return MCP_OUTPUT_MODES.includes(value as ToolDisplayConfig["mcpOutputMode"])
		? (value as ToolDisplayConfig["mcpOutputMode"])
		: DEFAULT_TOOL_DISPLAY_CONFIG.mcpOutputMode;
}

function toBashOutputMode(value: unknown): ToolDisplayConfig["bashOutputMode"] {
	return BASH_OUTPUT_MODES.includes(value as ToolDisplayConfig["bashOutputMode"])
		? (value as ToolDisplayConfig["bashOutputMode"])
		: DEFAULT_TOOL_DISPLAY_CONFIG.bashOutputMode;
}

function toDiffViewMode(value: unknown): ToolDisplayConfig["diffViewMode"] {
	if (value === "stacked") {
		// Backward compatibility with older config naming.
		return "unified";
	}

	return DIFF_VIEW_MODES.includes(value as ToolDisplayConfig["diffViewMode"])
		? (value as ToolDisplayConfig["diffViewMode"])
		: DEFAULT_TOOL_DISPLAY_CONFIG.diffViewMode;
}

function toToolFrameGlyphSet(value: unknown, fallback: ToolFrameConfig["defaultGlyphSet"]): ToolFrameConfig["defaultGlyphSet"] {
	return TOOL_FRAME_GLYPH_SETS.includes(value as ToolFrameConfig["defaultGlyphSet"])
		? (value as ToolFrameConfig["defaultGlyphSet"])
		: fallback;
}

function toToolFrameBackgroundMode(value: unknown): ToolFrameConfig["backgroundMode"] {
	return TOOL_FRAME_BACKGROUND_MODES.includes(value as ToolFrameConfig["backgroundMode"])
		? (value as ToolFrameConfig["backgroundMode"])
		: DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame.backgroundMode;
}

function toToolFrameDensity(value: unknown): ToolFrameConfig["density"] {
	return TOOL_FRAME_DENSITIES.includes(value as ToolFrameConfig["density"])
		? (value as ToolFrameConfig["density"])
		: DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame.density;
}

function toToolFrameStatusLine(value: unknown): ToolFrameConfig["statusLine"] {
	return TOOL_FRAME_STATUS_LINES.includes(value as ToolFrameConfig["statusLine"])
		? (value as ToolFrameConfig["statusLine"])
		: DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame.statusLine;
}

function cloneToolFrameConfig(config: ToolFrameConfig): ToolFrameConfig {
	return {
		...config,
		categoryGlyphSets: { ...config.categoryGlyphSets },
	};
}

function cloneDefaultConfig(): ToolDisplayConfig {
	return {
		...DEFAULT_TOOL_DISPLAY_CONFIG,
		registerToolOverrides: { ...DEFAULT_TOOL_DISPLAY_CONFIG.registerToolOverrides },
		toolFrame: cloneToolFrameConfig(DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame),
	};
}

function normalizeToolOverrideOwnership(
	rawOverrides: unknown,
	legacyRegisterReadToolOverride: unknown,
): ToolOverrideOwnership {
	const source = toRecord(rawOverrides);
	const defaults = DEFAULT_TOOL_DISPLAY_CONFIG.registerToolOverrides;
	const legacyReadDefault = toBoolean(legacyRegisterReadToolOverride, defaults.read);

	const overrides = { ...defaults };
	for (const toolName of BUILT_IN_TOOL_OVERRIDE_NAMES) {
		const fallback = toolName === "read" ? legacyReadDefault : defaults[toolName];
		overrides[toolName] = toBoolean(source[toolName], fallback);
	}

	return overrides;
}

function normalizeToolFrameCategoryGlyphSets(rawGlyphSets: unknown): ToolFrameCategoryGlyphSets {
	const source = toRecord(rawGlyphSets);
	const defaults = DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame.categoryGlyphSets;
	const glyphSets = { ...defaults };

	for (const category of TOOL_FRAME_CATEGORIES) {
		glyphSets[category] = toToolFrameGlyphSet(source[category], defaults[category]);
	}

	return glyphSets;
}

function normalizeToolFrameConfig(rawFrame: unknown): ToolFrameConfig {
	const source = toRecord(rawFrame);
	const defaults = DEFAULT_TOOL_DISPLAY_CONFIG.toolFrame;
	return {
		enabled: toBoolean(source.enabled, defaults.enabled),
		defaultGlyphSet: toToolFrameGlyphSet(source.defaultGlyphSet, defaults.defaultGlyphSet),
		backgroundMode: toToolFrameBackgroundMode(source.backgroundMode),
		density: toToolFrameDensity(source.density),
		statusLine: toToolFrameStatusLine(source.statusLine),
		titleIcon: toBoolean(source.titleIcon, defaults.titleIcon),
		categoryGlyphSets: normalizeToolFrameCategoryGlyphSets(source.categoryGlyphSets),
	};
}

export function normalizeToolDisplayConfig(raw: unknown): ToolDisplayConfig {
	const source =
		typeof raw === "object" && raw !== null ? (raw as LegacyToolDisplayConfigSource) : ({} as LegacyToolDisplayConfigSource);

	return {
		registerToolOverrides: normalizeToolOverrideOwnership(
			source.registerToolOverrides,
			source.registerReadToolOverride,
		),
		enableNativeUserMessageBox: toBoolean(
			source.enableNativeUserMessageBox,
			DEFAULT_TOOL_DISPLAY_CONFIG.enableNativeUserMessageBox,
		),
		readOutputMode: toReadOutputMode(source.readOutputMode),
		searchOutputMode: toSearchOutputMode(source.searchOutputMode),
		mcpOutputMode: toMcpOutputMode(source.mcpOutputMode),
		previewLines: clampNumber(source.previewLines, 1, 80, DEFAULT_TOOL_DISPLAY_CONFIG.previewLines),
		expandedPreviewMaxLines: clampNumber(
			source.expandedPreviewMaxLines,
			0,
			20_000,
			DEFAULT_TOOL_DISPLAY_CONFIG.expandedPreviewMaxLines,
		),
		bashOutputMode: toBashOutputMode(source.bashOutputMode),
		bashCollapsedLines: clampNumber(source.bashCollapsedLines, 0, 80, DEFAULT_TOOL_DISPLAY_CONFIG.bashCollapsedLines),
		bashCollapseMultilineCommands: toBoolean(
			source.bashCollapseMultilineCommands,
			DEFAULT_TOOL_DISPLAY_CONFIG.bashCollapseMultilineCommands,
		),
		diffViewMode: toDiffViewMode(source.diffViewMode),
		diffSplitMinWidth: clampNumber(source.diffSplitMinWidth, 70, 240, DEFAULT_TOOL_DISPLAY_CONFIG.diffSplitMinWidth),
		diffCollapsedLines: clampNumber(source.diffCollapsedLines, 4, 240, DEFAULT_TOOL_DISPLAY_CONFIG.diffCollapsedLines),
		diffWordWrap: toBoolean(source.diffWordWrap, DEFAULT_TOOL_DISPLAY_CONFIG.diffWordWrap),
		showTruncationHints: toBoolean(source.showTruncationHints, DEFAULT_TOOL_DISPLAY_CONFIG.showTruncationHints),
		showRtkCompactionHints: toBoolean(
			source.showRtkCompactionHints,
			DEFAULT_TOOL_DISPLAY_CONFIG.showRtkCompactionHints,
		),
		toolFrame: normalizeToolFrameConfig(source.toolFrame),
	};
}

export function loadToolDisplayConfig(): ConfigLoadResult {
	if (!existsSync(CONFIG_FILE)) {
		return { config: cloneDefaultConfig() };
	}

	try {
		const rawText = readFileSync(CONFIG_FILE, "utf-8");
		const rawConfig = JSON.parse(rawText) as unknown;
		return { config: normalizeToolDisplayConfig(rawConfig) };
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		return {
			config: cloneDefaultConfig(),
			error: `Failed to parse ${CONFIG_FILE}: ${message}`,
		};
	}
}

export function saveToolDisplayConfig(config: ToolDisplayConfig): ConfigSaveResult {
	const normalized = normalizeToolDisplayConfig(config);
	const tmpFile = `${CONFIG_FILE}.tmp`;

	try {
		mkdirSync(CONFIG_DIR, { recursive: true });
		writeFileSync(tmpFile, `${JSON.stringify(normalized, null, 2)}\n`, "utf-8");
		renameSync(tmpFile, CONFIG_FILE);
		return { success: true };
	} catch (error) {
		try {
			if (existsSync(tmpFile)) {
				unlinkSync(tmpFile);
			}
		} catch {
			// Ignore cleanup errors.
		}
		const message = error instanceof Error ? error.message : String(error);
		return {
			success: false,
			error: `Failed to save ${CONFIG_FILE}: ${message}`,
		};
	}
}

export function getToolDisplayConfigPath(): string {
	return CONFIG_FILE;
}
