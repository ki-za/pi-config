import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";

type TextBlock = { type: "text"; text: string };

const ASSISTANT_DIVIDER = "\n\n---\n\n";

function isTextBlock(block: unknown): block is TextBlock {
  return (
    typeof block === "object" &&
    block !== null &&
    "type" in block &&
    (block as { type?: unknown }).type === "text" &&
    "text" in block &&
    typeof (block as { text?: unknown }).text === "string"
  );
}

function newestAssistantMessage(ctx: ExtensionContext) {
  const branch = ctx.sessionManager.getBranch();

  for (let i = branch.length - 1; i >= 0; i--) {
    const entry = branch[i];
    if (entry.type !== "message") continue;

    const message = entry.message;
    if (!("role" in message) || message.role !== "assistant") continue;

    const text = message.content.filter(isTextBlock).map((part) => part.text).join("\n");
    if (text.trim()) return text;
  }

  return undefined;
}

function buildEditorText(currentInput: string, assistantText: string) {
  const trimmedInput = currentInput.trimEnd();
  if (!trimmedInput) return assistantText;
  return `${trimmedInput}${ASSISTANT_DIVIDER}${assistantText}`;
}

function openNvim(filePath: string) {
  return new Promise<boolean>((resolve) => {
    try {
      const child = spawn("nvim", [filePath], { stdio: "inherit" });

      child.on("error", () => resolve(false));
      child.on("exit", (code) => resolve(code === 0));
    } catch {
      resolve(false);
    }
  });
}

export default function (pi: ExtensionAPI) {
  async function editAssistantIntoPrompt(_args: string, ctx: ExtensionContext) {
    const assistantText = newestAssistantMessage(ctx);

    if (!assistantText) {
      ctx.ui.notify("No assistant message found", "error");
      return;
    }

    const tempDir = await mkdtemp(join(tmpdir(), "pi-edit-assistant-"));
    const tempFile = join(tempDir, "prompt.md");

    try {
      await writeFile(tempFile, buildEditorText(ctx.ui.getEditorText(), assistantText), "utf8");

      const saved = await openNvim(tempFile);
      if (!saved) {
        ctx.ui.notify("nvim exited without saving prompt", "error");
        return;
      }

      ctx.ui.setEditorText(await readFile(tempFile, "utf8"));
      ctx.ui.notify("Prompt updated from nvim", "success");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  }

  pi.registerCommand("edit-assistant", {
    description: "Edit the prompt buffer in nvim with the latest assistant message included",
    handler: editAssistantIntoPrompt,
  });

  pi.registerCommand("ea", {
    description: "Alias for /edit-assistant",
    handler: editAssistantIntoPrompt,
  });

  pi.registerShortcut("ctrl+shift+g", {
    description: "Edit prompt in nvim with latest assistant message included",
    handler: async (ctx) => {
      await editAssistantIntoPrompt("", ctx);
    },
  });
}
