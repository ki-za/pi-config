import { Text } from "@mariozechner/pi-tui";

const BASH_RUNNING_MARKER = "⠋";
const BASH_SPINNER_STATE_KEY = "__piToolDisplayBashSpinner";

interface BashCallArgs {
	command?: string;
	timeout?: number;
}

interface BashCallRenderOptions {
	collapseMultilineCommands: boolean;
}

interface BashCallRenderTheme {
	fg(color: string, text: string): string;
	bold(text: string): string;
}

interface BashSpinnerState {
	startedAt?: number;
}

interface BashSpinnerStateCarrier {
	[BASH_SPINNER_STATE_KEY]?: BashSpinnerState;
}

interface BashCallRenderContextLike {
	executionStarted: boolean;
	isPartial: boolean;
	lastComponent?: unknown;
	state?: unknown;
}

function toStateCarrier(value: unknown): BashSpinnerStateCarrier | undefined {
	if (!value || typeof value !== "object") {
		return undefined;
	}
	return value as BashSpinnerStateCarrier;
}

function getOrCreateSpinnerState(value: unknown): BashSpinnerState | undefined {
	const carrier = toStateCarrier(value);
	if (!carrier) {
		return undefined;
	}

	const existing = carrier[BASH_SPINNER_STATE_KEY];
	if (existing) {
		return existing;
	}

	const created: BashSpinnerState = {};
	carrier[BASH_SPINNER_STATE_KEY] = created;
	return created;
}

function resetSpinner(state: BashSpinnerState | undefined): void {
	if (state) {
		state.startedAt = undefined;
	}
}

function formatElapsed(elapsedMs: number): string {
	const totalSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
	if (totalSeconds < 60) {
		return `${totalSeconds}s`;
	}

	const totalMinutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	if (totalMinutes < 60) {
		return `${totalMinutes}m ${seconds}s`;
	}

	const hours = Math.floor(totalMinutes / 60);
	const minutes = totalMinutes % 60;
	return `${hours}h ${minutes}m`;
}

function splitCommandLines(command: string): string[] {
	return command.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
}

function formatCommandDisplay(
	command: string | undefined,
	options: BashCallRenderOptions,
	theme: BashCallRenderTheme,
): string {
	if (typeof command !== "string" || command.trim().length === 0) {
		return theme.fg("accent", "...");
	}

	if (!options.collapseMultilineCommands) {
		return theme.fg("accent", command);
	}

	const lines = splitCommandLines(command);
	if (lines.length <= 1) {
		return theme.fg("accent", command);
	}

	const visibleLineCount = lines.at(-1) === "" ? lines.length - 1 : lines.length;
	const firstLine = lines[0]?.trimEnd() || command.trimStart().split(/\r?\n/, 1)[0] || "...";
	return `${theme.fg("accent", firstLine)}${theme.fg("muted", ` … (${visibleLineCount} lines)`)}`;
}

function buildBashCallText(
	args: BashCallArgs,
	options: BashCallRenderOptions,
	theme: BashCallRenderTheme,
	spinnerFrame?: string,
	elapsedMs?: number,
): string {
	const commandDisplay = formatCommandDisplay(args.command, options, theme);
	const timeoutSuffix = args.timeout
		? theme.fg("muted", ` (timeout ${args.timeout}s)`)
		: "";
	const spinnerPrefix = spinnerFrame ? `${theme.fg("warning", `${spinnerFrame} `)}` : "";
	const elapsedSuffix =
		spinnerFrame && elapsedMs !== undefined
			? theme.fg("muted", ` · ${formatElapsed(elapsedMs)}`)
			: "";

	return `${spinnerPrefix}${theme.fg("toolTitle", theme.bold("$"))} ${commandDisplay}${timeoutSuffix}${elapsedSuffix}`;
}

export function renderBashCall(
	args: BashCallArgs,
	theme: BashCallRenderTheme,
	context: BashCallRenderContextLike,
	options: BashCallRenderOptions,
): Text {
	const spinnerState = getOrCreateSpinnerState(context.state);
	const text = context.lastComponent instanceof Text ? context.lastComponent : new Text("", 0, 0);
	const shouldSpin = context.executionStarted && context.isPartial;

	if (shouldSpin && spinnerState) {
		spinnerState.startedAt ??= Date.now();
	}

	if (!shouldSpin) {
		resetSpinner(spinnerState);
	}

	const spinnerFrame = shouldSpin ? BASH_RUNNING_MARKER : undefined;
	const elapsedMs = shouldSpin && spinnerState?.startedAt !== undefined
		? Date.now() - spinnerState.startedAt
		: undefined;
	text.setText(buildBashCallText(args, options, theme, spinnerFrame, elapsedMs));
	return text;
}
