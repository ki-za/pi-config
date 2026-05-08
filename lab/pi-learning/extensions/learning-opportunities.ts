import type { ExtensionAPI, ExtensionCommandContext } from "@mariozechner/pi-coding-agent";

/**
 * Registers Claude-style slash command aliases for the packaged Pi skills.
 * @param pi - Pi extension API used to register commands and send skill invocations.
 * @returns Nothing.
 */
export default function (pi: ExtensionAPI) {
	pi.registerCommand("learning-opportunities", {
		description: "Run the learning-opportunities skill",
		handler: async (args, ctx) => {
			queueSkillCommand(pi, ctx, "learning-opportunities", args);
		},
	});

	pi.registerCommand("orient", {
		description: "Run the orient skill",
		handler: async (args, ctx) => {
			queueSkillCommand(pi, ctx, "orient", args);
		},
	});
}

function queueSkillCommand(pi: ExtensionAPI, ctx: ExtensionCommandContext, skillName: string, args: string): void {
	const trimmedArguments = args.trim();
	const skillCommand = trimmedArguments.length > 0 ? `/skill:${skillName} ${trimmedArguments}` : `/skill:${skillName}`;

	if (ctx.isIdle()) {
		pi.sendUserMessage(skillCommand);
		return;
	}

	pi.sendUserMessage(skillCommand, { deliverAs: "followUp" });
	ctx.ui.notify(`Queued ${skillCommand}`, "info");
}
