import type { Component } from "@mariozechner/pi-tui";
import { Text, truncateToWidth, visibleWidth } from "@mariozechner/pi-tui";
import type {
	BuiltInToolOverrideName,
	ToolDisplayConfig,
	ToolFrameCategory,
	ToolFrameGlyphSet,
} from "./types.js";

export type ToolFrameSlot = "title" | "result";

interface ToolFrameGlyphSetDefinition {
	titlePrefix              : string;
	resultFirstPrefix        : string;
	resultContinuationPrefix : string;
}

const GLYPH_SETS: Record<ToolFrameGlyphSet, ToolFrameGlyphSetDefinition> = {
	none: {
		titlePrefix: "",
		resultFirstPrefix: "",
		resultContinuationPrefix: "",
	},
	"quiet-dot"                : {
		titlePrefix              : "•",
		resultFirstPrefix        : "·",
		resultContinuationPrefix : "·",
	},
	"edit-quote"               : {
		titlePrefix              : "",
		resultFirstPrefix        : "│",
		resultContinuationPrefix : "│",
	},
	"write-file"               : {
		titlePrefix              : "",
		resultFirstPrefix        : "╰",
		resultContinuationPrefix : "│",
	},
	chevron                    : {
		titlePrefix              : "",
		resultFirstPrefix        : "",
		resultContinuationPrefix : "",
	},
	"bash-compact"             : {
		titlePrefix              : "╭",
		resultFirstPrefix        : "╰",
		resultContinuationPrefix : "│",
	},
	"top-corner-error"         : {
		titlePrefix              : "╭",
		resultFirstPrefix        : "│",
		resultContinuationPrefix : "│",
	},
};

interface RenderThemeLike {
	fg(color  : string, text : string) : string;
	bg?(color : string, text : string) : string;
}

export interface ToolFrameState {
	isPartial? : boolean;
	isError?   : boolean;
	command?   : string;
}

const TOOL_TITLE_PREFIXES: Partial<Record<BuiltInToolOverrideName, string>> = {
	read: "",
	grep: "",
	find: "󰱼",
	ls: "",
	edit: "",
	write: "󰽤",
};

const LAT_COMMAND_PREFIX = "";
const LAT_SUBCOMMANDS    = new Set([
	"check",
	"search",
	"section",
	"locate",
	"refs",
	"expand",
	"index",
	"init",
]);

function getLatSubcommand(command: string | undefined): string | undefined {
	const parts = command?.trim().split(/\s+/) ?? [];
	if (parts[0] !== "lat") {
		return undefined;
	}
	return LAT_SUBCOMMANDS.has(parts[1] ?? "") ? parts[1] : undefined;
}

function getToolTitlePrefix(
	toolName : BuiltInToolOverrideName,
	config   : ToolDisplayConfig,
	state    : ToolFrameState,
)          : string | undefined {
	if (!config.toolFrame.titleIcon) {
		return undefined;
	}

	const latSubcommand =
		toolName === "bash" ? getLatSubcommand(state.command) : undefined;
	if (latSubcommand) {
		return LAT_COMMAND_PREFIX;
	}

	return TOOL_TITLE_PREFIXES[toolName];
}

export function getToolFrameCategory(
	toolName: BuiltInToolOverrideName,
	state: ToolFrameState = {},
): ToolFrameCategory {
	if (state.isError) {
		return "error";
	}

	if (toolName === "edit") {
		return "edit";
	}
	if (toolName === "write") {
		return "write";
	}
	if (toolName === "bash") {
		return state.isPartial ? "executeRunning" : "executeCompleted";
	}
	return "inspect";
}

export function getToolFrameGlyphSet(
	config   : ToolDisplayConfig,
	category : ToolFrameCategory,
)          : ToolFrameGlyphSet {
	return (
		config.toolFrame.categoryGlyphSets[category] ??
		config.toolFrame.defaultGlyphSet
	);
}

function renderPrefix(
	prefix : string,
	config : ToolDisplayConfig,
	theme  : RenderThemeLike,
)        : string {
	if (!prefix) {
		return "";
	}

	if (config.toolFrame.backgroundMode === "rail-only") {
		return theme.fg("accent", prefix);
	}

	return theme.fg("muted", prefix);
}

function renderContent(
	line   : string,
	slot   : ToolFrameSlot,
	config : ToolDisplayConfig,
	theme  : RenderThemeLike,
)        : string {
	if (config.toolFrame.backgroundMode === "title-only" && slot === "title") {
		return theme.bg?.("toolPendingBg", line) ?? line;
	}
	if (
		config.toolFrame.backgroundMode === "content-subtle" &&
		slot === "result"
	) {
		return theme.bg?.("toolSuccessBg", line) ?? line;
	}
	return line;
}

function meaningfulLines(lines: string[]): string[] {
	if (lines.length === 0) {
		return [];
	}
	if (lines.every((line) => line.trim().length === 0)) {
		return [];
	}
	return lines;
}

export class ToolFrameComponent implements Component {
	constructor(
		private readonly child                : Component,
		private readonly slot                 : ToolFrameSlot,
		private readonly glyphSet             : ToolFrameGlyphSet,
		private readonly config               : ToolDisplayConfig,
		private readonly theme                : RenderThemeLike,
		private readonly titlePrefixOverride? : string,
	) {}

	render(width: number): string[] {
		const definition = GLYPH_SETS[this.glyphSet] ?? GLYPH_SETS.none;
		const titlePrefix = this.titlePrefixOverride ?? definition.titlePrefix;
		const prefixes =
			this.slot === "title"
				? [titlePrefix]
				: [definition.resultFirstPrefix, definition.resultContinuationPrefix];
		if (prefixes.every((prefix) => prefix.length === 0)) {
			return this.child.render(width);
		}

		const separator   = " ";
		const prefixWidth = Math.max(
			1,
			...prefixes.map((prefix) => visibleWidth(`${prefix}${separator}`)),
		);
		const contentWidth = Math.max(1, width - prefixWidth);
		const lines        = meaningfulLines(this.child.render(contentWidth));
		const visibleLines = this.slot === "title" ? lines.slice(0, 1) : lines;
		if (visibleLines.length === 0) {
			return [];
		}

		return visibleLines.map((line, index) => {
			const plainPrefix =
				this.slot === "title"
					? titlePrefix
					: index === 0
						? definition.resultFirstPrefix
						: definition.resultContinuationPrefix;
			if (!plainPrefix) {
				return truncateToWidth(line, Math.max(1, width));
			}

			const prefix  = renderPrefix(plainPrefix, this.config, this.theme);
			const fitted  = truncateToWidth(line, contentWidth);
			const content = renderContent(fitted, this.slot, this.config, this.theme);
			return truncateToWidth(
				`${prefix}${separator}${content}`,
				Math.max(1, width),
			);
		});
	}

	invalidate(): void {
		this.child.invalidate?.();
	}
}

export function frameToolComponent(options : {
	component                                : Component;
	slot                                     : ToolFrameSlot;
	toolName                                 : BuiltInToolOverrideName;
	config                                   : ToolDisplayConfig;
	theme                                    : RenderThemeLike;
	state?                                   : ToolFrameState;
})                                         : Component {
	if (!options.config.toolFrame.enabled) {
		return options.component;
	}

	const category = getToolFrameCategory(options.toolName, options.state);
	const glyphSet = getToolFrameGlyphSet(options.config, category);
	return new ToolFrameComponent(
		options.component,
		options.slot,
		glyphSet,
		options.config,
		options.theme,
		options.slot === "title"
			? getToolTitlePrefix(
					options.toolName,
					options.config,
					options.state ?? {},
				)
			: undefined,
	);
}

export function emptyToolFrameText(): Text {
	return new Text("", 0, 0);
}
