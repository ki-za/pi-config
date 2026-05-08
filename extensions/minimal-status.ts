import { execFileSync } from "node:child_process";
import { CustomEditor, type ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@mariozechner/pi-tui";

const LEFT_INDENT        = "";
const RIGHT_INDENT       = "";
const GIT_DIRTY_CACHE_MS = 1500;
const SINGLE_LINE_PROMPT = " ";

type DirtyCache = {
	cwd       : string;
	checkedAt : number;
	dirty     : boolean;
};

let dirtyCache: DirtyCache | undefined;

function homeRelative(path: string): string {
	const home = process.env.HOME || process.env.USERPROFILE;
	if (home && path.startsWith(home)) return `~${path.slice(home.length)}`;
	return path;
}

function formatTokens(count: number): string {
	if (count < 1000) return String(count);
	if (count < 10000) return `${(count / 1000).toFixed(1)}k`;
	if (count < 1000000) return `${Math.round(count / 1000)}k`;
	if (count < 10000000) return `${(count / 1000000).toFixed(1)}M`;
	return `${Math.round(count / 1000000)}M`;
}

function gitIsDirty(cwd: string): boolean {
	const now = Date.now();
	if (
		dirtyCache &&
		dirtyCache.cwd === cwd &&
		now - dirtyCache.checkedAt < GIT_DIRTY_CACHE_MS
	) {
		return dirtyCache.dirty;
	}

	let dirty = false;
	try {
		const output = execFileSync("git", ["status", "--porcelain"], {
			cwd,
			encoding : "utf8",
			stdio    : ["ignore", "pipe", "ignore"],
			timeout  : 500,
		});
		dirty = output.trim().length > 0;
	} catch {
		dirty = false;
	}

	dirtyCache = { cwd, checkedAt: now, dirty };
	return dirty;
}

function modelLabel(modelId: string | undefined): string {
	if (!modelId) return "no-model";
	return modelId.split("/").at(-1) || modelId;
}

function stripAnsi(text: string): string {
	return text.replace(/\x1b\[[0-9;]*m/g, "");
}

function parseScrollIndicator(line: string): string | undefined {
	const match = stripAnsi(line).match(/─── ([↑↓]) (\d+) more /);
	return match ? `${match[1]}${match[2]}` : undefined;
}

function isEditorBorder(line: string): boolean {
	const plain = stripAnsi(line).trim();
	return /^─+$/.test(plain) || parseScrollIndicator(line) !== undefined;
}

function dimText(text: string): string {
	return `\x1b[2m${text}\x1b[22m`;
}

class MinimalPromptEditor extends CustomEditor {
	render(width: number): string[] {
		const color = (text: string) => this.borderColor(text);
		const prefixWidth = visibleWidth(color(SINGLE_LINE_PROMPT));
		const editorWidth = Math.max(1, width - prefixWidth);
		const lines = super.render(editorWidth);
		if (lines.length === 0) return lines;

		const topIndicator      = parseScrollIndicator(lines[0]);
		const withoutTop        = lines.slice(1);
		const bottomBorderIndex = withoutTop.findIndex(isEditorBorder);
		const bottomIndicator =
			bottomBorderIndex >= 0
				? parseScrollIndicator(withoutTop[bottomBorderIndex])
				: undefined;
		const inputLines =
			bottomBorderIndex >= 0
				? [
						...withoutTop.slice(0, bottomBorderIndex),
						...withoutTop.slice(bottomBorderIndex + 1),
					]
				: withoutTop;

		const contentLines = inputLines.map((line) => line.trimStart());
		const indicators = [topIndicator, bottomIndicator].filter(Boolean).join("");

		if (contentLines.length <= 1 && !indicators) {
			const prefix = color(SINGLE_LINE_PROMPT);
			const content = contentLines[0] ?? "";
			return [truncateToWidth(`${prefix}${content}`, width, "")];
		}

		const rendered: string[] = [];
		if (indicators)
			rendered.push(truncateToWidth(dimText(indicators), width, ""));

		contentLines.forEach((line, index) => {
			const isFirst = index === 0;
			const isLast  = index === contentLines.length - 1;
			const marker = isFirst ? "╭›" : isLast ? "╰ " : "│ ";
			const prefix = `${color(marker)} `;
			rendered.push(
				truncateToWidth(`${prefix}${line}`, width, ""),
			);
		});
		return rendered;
	}
}

export default function (pi: ExtensionAPI) {
	pi.on("session_start", async (_event, ctx) => {
		if (!ctx.hasUI) return;

		ctx.ui.setEditorComponent(
			(tui, theme, keybindings) =>
				new MinimalPromptEditor(tui, theme, keybindings, { paddingX: 0 }),
		);

		ctx.ui.setFooter((tui, theme, footerData) => {
			const rerender = () => tui.requestRender();
			const unsubBranch = footerData.onBranchChange(rerender);
			const interval    = setInterval(rerender, GIT_DIRTY_CACHE_MS);
			interval.unref?.();

			return {
				dispose() {
					unsubBranch();
					clearInterval(interval);
				},
				invalidate() {},
				render(width: number): string[] {
					const cwd        = ctx.sessionManager.getCwd() || ctx.cwd;
					const branch     = footerData.getGitBranch();
					const branchText = branch
						? ` ${branch}${gitIsDirty(cwd) ? "*" : ""}`
						: "";
					const sessionName = ctx.sessionManager.getSessionName();
					const sessionText = sessionName ? ` • ${sessionName}` : "";
					const left = theme.fg(
						"dim",
						`${LEFT_INDENT}${homeRelative(cwd)}${branchText}${sessionText}`,
					);

					const usage = ctx.getContextUsage();
					const windowTokens =
						usage?.contextWindow ?? ctx.model?.contextWindow ?? 0;
					const percent =
						usage?.percent == null ? "?" : `${usage.percent.toFixed(1)}%`;
					let contextText = `${percent}/${formatTokens(windowTokens)}`;
					if ((usage?.percent ?? 0) > 90)
						contextText = theme.fg("error", contextText);
					else if ((usage?.percent ?? 0) > 70)
						contextText = theme.fg("warning", contextText);

					const thinking = ctx.model?.reasoning
						? pi.getThinkingLevel()
						: undefined;
					const rightParts = [
						contextText,
						modelLabel(ctx.model?.id),
						thinking,
					].filter(Boolean);
					const right = theme.fg(
						"dim",
						`${rightParts.join(" • ")}${RIGHT_INDENT}`,
					);

					const leftWidth  = visibleWidth(left);
					const rightWidth = visibleWidth(right);
					const padding    = " ".repeat(
						Math.max(1, width - leftWidth - rightWidth),
					);
					return [truncateToWidth(left + padding + right, width)];
				},
			};
		});
	});
}
