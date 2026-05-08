import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";
import { isBashToolResult } from "@mariozechner/pi-coding-agent";

interface LearningOpportunitiesAutoState {
	sessionId: string;
	offers: number;
}

const autoStateEntryType = "learning-opportunities-auto-state";
const autoNudge =
	"[learning-opportunities-auto] The user just committed code. Per the learning-opportunities skill, consider whether this is a good moment to offer a learning exercise. If the committed work involved new files, schema changes, architectural decisions, refactors, or unfamiliar patterns, ask the user (one short sentence) if they'd like a 10-15 minute exercise. Do not start the exercise until they confirm. If they decline, note it — no more offers this session.";

/**
 * Nudges Pi to offer learning exercises after successful git commits run through the bash tool.
 * @param pi - Pi extension API used to watch tool results, persist session state, and inject custom context.
 * @returns Nothing.
 */
export default function (pi: ExtensionAPI) {
	let currentSessionState: LearningOpportunitiesAutoState = { sessionId: "", offers: 0 };

	const restoreSessionState = (ctx: ExtensionContext): void => {
		currentSessionState = loadSessionState(ctx);
	};

	pi.on("session_start", async (_event, ctx) => {
		restoreSessionState(ctx);
	});

	pi.on("session_switch", async (_event, ctx) => {
		restoreSessionState(ctx);
	});

	pi.on("session_fork", async (_event, ctx) => {
		restoreSessionState(ctx);
	});

	pi.on("tool_result", async (event, ctx) => {
		if (!isBashToolResult(event)) return;
		if (currentSessionState.sessionId.length === 0) restoreSessionState(ctx);
		if (event.isError) return;

		const command = typeof event.input.command === "string" ? event.input.command : "";
		if (!looksLikeGitCommit(command)) return;
		if (currentSessionState.offers >= 2) return;

		currentSessionState = {
			sessionId: currentSessionState.sessionId || ctx.sessionManager.getSessionId(),
			offers: currentSessionState.offers + 1,
		};
		pi.appendEntry(autoStateEntryType, currentSessionState);

		pi.sendMessage(
			{
				customType: "learning-opportunities-auto",
				content: autoNudge,
				display: false,
				details: {
					command,
					offers: currentSessionState.offers,
				},
			},
			{ deliverAs: "steer", triggerTurn: true },
		);
	});
}

function loadSessionState(ctx: ExtensionContext): LearningOpportunitiesAutoState {
	const sessionId = ctx.sessionManager.getSessionId();
	const sessionState: LearningOpportunitiesAutoState = { sessionId, offers: 0 };

	for (const entry of ctx.sessionManager.getEntries()) {
		if (entry.type !== "custom" || entry.customType !== autoStateEntryType) continue;

		const data = entry.data as Partial<LearningOpportunitiesAutoState> | undefined;
		if (!data || data.sessionId !== sessionId || typeof data.offers !== "number") continue;
		sessionState.offers = data.offers;
	}

	return sessionState;
}

function looksLikeGitCommit(command: string): boolean {
	return /\bgit\b[\s\S]*\bcommit\b/.test(command);
}
