export const READ_OUTPUT_MODES = ["hidden", "summary", "preview"] as const;
export const SEARCH_OUTPUT_MODES = ["hidden", "count", "preview"] as const;
export const MCP_OUTPUT_MODES = ["hidden", "summary", "preview"] as const;
export const BASH_OUTPUT_MODES = ["opencode", "summary", "preview"] as const;
export const DIFF_VIEW_MODES = ["auto", "split", "unified"] as const;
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
export const TOOL_FRAME_BACKGROUND_MODES = [
	"none",
	"title-only",
	"rail-only",
	"content-subtle",
] as const;
export const TOOL_FRAME_DENSITIES = ["compact", "normal", "spacious"] as const;
export const TOOL_FRAME_STATUS_LINES = ["none", "auto", "always"] as const;

export type ReadOutputMode = (typeof READ_OUTPUT_MODES)[number];
export type SearchOutputMode = (typeof SEARCH_OUTPUT_MODES)[number];
export type McpOutputMode = (typeof MCP_OUTPUT_MODES)[number];
export type BashOutputMode = (typeof BASH_OUTPUT_MODES)[number];
export type DiffViewMode = (typeof DIFF_VIEW_MODES)[number];
export type ToolFrameGlyphSet = (typeof TOOL_FRAME_GLYPH_SETS)[number];
export type ToolFrameCategory = (typeof TOOL_FRAME_CATEGORIES)[number];
export type ToolFrameBackgroundMode = (typeof TOOL_FRAME_BACKGROUND_MODES)[number];
export type ToolFrameDensity = (typeof TOOL_FRAME_DENSITIES)[number];
export type ToolFrameStatusLine = (typeof TOOL_FRAME_STATUS_LINES)[number];

export const BUILT_IN_TOOL_OVERRIDE_NAMES = [
	"read",
	"grep",
	"find",
	"ls",
	"bash",
	"edit",
	"write",
] as const;

export type BuiltInToolOverrideName = (typeof BUILT_IN_TOOL_OVERRIDE_NAMES)[number];

export interface ToolOverrideOwnership {
	read: boolean;
	grep: boolean;
	find: boolean;
	ls: boolean;
	bash: boolean;
	edit: boolean;
	write: boolean;
}

export interface ToolFrameCategoryGlyphSets {
	inspect: ToolFrameGlyphSet;
	edit: ToolFrameGlyphSet;
	write: ToolFrameGlyphSet;
	executeRunning: ToolFrameGlyphSet;
	executeCompleted: ToolFrameGlyphSet;
	error: ToolFrameGlyphSet;
}

export interface ToolFrameConfig {
	enabled: boolean;
	defaultGlyphSet: ToolFrameGlyphSet;
	backgroundMode: ToolFrameBackgroundMode;
	density: ToolFrameDensity;
	statusLine: ToolFrameStatusLine;
	titleIcon: boolean;
	categoryGlyphSets: ToolFrameCategoryGlyphSets;
}

export interface ToolDisplayConfig {
	registerToolOverrides: ToolOverrideOwnership;
	enableNativeUserMessageBox: boolean;
	readOutputMode: ReadOutputMode;
	searchOutputMode: SearchOutputMode;
	mcpOutputMode: McpOutputMode;
	previewLines: number;
	expandedPreviewMaxLines: number;
	bashOutputMode: BashOutputMode;
	bashCollapsedLines: number;
	bashCollapseMultilineCommands: boolean;
	diffViewMode: DiffViewMode;
	diffSplitMinWidth: number;
	diffCollapsedLines: number;
	diffWordWrap: boolean;
	showTruncationHints: boolean;
	showRtkCompactionHints: boolean;
	toolFrame: ToolFrameConfig;
}

export const DEFAULT_TOOL_FRAME_CONFIG: ToolFrameConfig = {
	enabled: false,
	defaultGlyphSet: "quiet-dot",
	backgroundMode: "none",
	density: "compact",
	statusLine: "auto",
	titleIcon: true,
	categoryGlyphSets: {
		inspect: "quiet-dot",
		edit: "edit-quote",
		write: "write-file",
		executeRunning: "chevron",
		executeCompleted: "bash-compact",
		error: "top-corner-error",
	},
};

export const DEFAULT_TOOL_DISPLAY_CONFIG: ToolDisplayConfig = {
	registerToolOverrides: {
		read: true,
		grep: true,
		find: true,
		ls: true,
		bash: true,
		edit: true,
		write: true,
	},
	enableNativeUserMessageBox: true,
	readOutputMode: "hidden",
	searchOutputMode: "hidden",
	mcpOutputMode: "hidden",
	previewLines: 8,
	expandedPreviewMaxLines: 4000,
	bashOutputMode: "opencode",
	bashCollapsedLines: 10,
	bashCollapseMultilineCommands: true,
	diffViewMode: "auto",
	diffSplitMinWidth: 120,
	diffCollapsedLines: 24,
	diffWordWrap: true,
	showTruncationHints: false,
	showRtkCompactionHints: false,
	toolFrame: DEFAULT_TOOL_FRAME_CONFIG,
};

export interface ConfigLoadResult {
	config: ToolDisplayConfig;
	error?: string;
}

export interface ConfigSaveResult {
	success: boolean;
	error?: string;
}
