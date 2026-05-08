---
name: commit
description:
  Create a well-formed git commit from current changes using session history for
  rationale and summary. Use when asked to commit, prepare a commit message, or
  finalize ready work.
---

# Commit

Create one commit that matches the actual staged work.

## Goals

- Produce a commit that reflects the staged changes and session context.
- Make Git history easy to scan in `log`, rebase, shortlog, GitHub, and
  patch/email tooling.
- Follow the repo's commit conventions when they exist.
- Include a body when rationale, trade-offs, side effects, issue links, or
  validation would help future readers.

## Inputs

- Pi session history for intent and rationale.
- `git status`, `git diff`, and `git diff --staged` for the actual changes.
- Repo-specific commit conventions if documented.

## Steps

1. Read session history to identify scope, intent, and rationale.
2. Inspect the working tree and staged changes with `git status`,
   `git diff`, and `git diff --staged`.
3. Stage only the intended files. Prefer explicit paths or `git add -p`.
   Do not sweep unrelated changes into the commit.
4. Sanity-check newly added files. If anything looks random or likely ignored
   (build artifacts, logs, temp files), stop and fix the index before
   committing.
5. If staging is incomplete or includes unrelated files, fix the index or ask
   for confirmation. If a concise subject is hard to write, check whether the
   staged changes should be split into smaller atomic commits.
6. Choose the subject format:
   - If the repo uses Conventional Commits, choose a matching type and
     optional scope, such as `feat(scope): ...`, `fix(scope): ...`, or
     `refactor(scope): ...`.
   - Otherwise use a capitalized imperative subject, such as `Fix login
     redirect`.
7. Write the subject as a concise summary of what the commit introduces:
   - Capitalize the first word.
   - Imperative mood: `Fix bug`, not `Fixed bug` or `Fixes bug`.
   - It should complete: `If applied, this commit will ...`.
   - Aim for 50 characters or fewer; treat 72 as the hard ceiling.
   - No trailing period.
8. If a body is useful, separate it from the subject with one blank line.
   Without that blank line, Git tools can confuse subject and body.
9. Write a body that includes only useful future context:
   - What changed, if the subject is not enough.
   - Why it changed: prior behavior, problem solved, trade-offs, side effects,
     or unintuitive consequences.
   - Deterministic validation run, when one was needed. Omit the validation
     section entirely when no deterministic verification was required. Do not
     list `lat_check` as commit validation; it is a documentation consistency
     check, not proof that the committed behavior works.
   - Issue or PR references at the bottom, such as `Resolves: #123`.
   Prefer explaining what and why; avoid narrating how unless the diff cannot
   make it clear.
10. Wrap body lines at about 72 characters. Use blank lines between
    paragraphs. Bullets are fine; use a hanging indent for wrapped bullet
    text.
11. Create the commit message with a here-doc or temp file and use
    `git commit -F <file>` so newlines are literal.
12. Commit only when the message matches the staged changes. If the diff and
    message disagree, fix the index or revise the message first.

## Output

- A single commit whose message reflects the staged work and session context.

## Template

Type and scope are examples only. Adjust them to fit the repo and change.
Keep the subject near 50 characters and wrap the body near 72.

```text
<type>(<scope>): <short summary>

Summary:
- <what changed>
- <what changed>

Rationale:
- <why it changed>
- <trade-off or side effect, if relevant>

Validation:
- <deterministic test or check, not lat_check>

Resolves: #<issue>
```

Omit the `Validation:` section when no deterministic verification was required.
