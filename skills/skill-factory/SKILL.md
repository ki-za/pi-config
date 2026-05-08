---
name: skill-factory
description: Create or refine Pi skills with structured discovery, trigger wording review, and lean resource planning. Use when designing a new skill, adapting a skill from another agent, or hardening an existing skill for reliable activation.
---

# Skill Factory

Create Pi skills that trigger cleanly, stay lean, and carry only the knowledge the model truly needs.

Adapted from the Claude-oriented `lexler/skill-factory` pattern. Keep the workflow. Swap only the platform-specific pieces.

## Start Here

- Read `references/pi-skill-guidelines.md` before drafting or revising a skill.
- If Zack points to an existing skill or repo, inspect it first. Preserve good patterns before rewriting.
- Ask only the minimum questions needed to lock scope.
- Prefer improving an existing skill over creating a near-duplicate.

## Workflow

### 1. Clarify the Goal

Lock these first:

- What task should Pi handle better?
- What knowledge or workflow is missing from Pi's default competence?
- Is this a new skill, a refinement, or an adaptation from another agent system?
- Are examples, reference docs, scripts, or templates actually needed?

Get 2-4 concrete example requests when scope is fuzzy.

### 2. Propose Name and Description

Treat the description as the trigger surface. Pi decides whether to load the skill from the frontmatter, not from the body.

For the name:

- lowercase letters, digits, hyphens
- concise; capture essence, not marketing
- avoid collisions with nearby skills when possible

For the description:

- lead with what the skill does
- add trigger context only when it adds signal
- avoid vague nouns and broad verbs that cause false positives
- remove words that do not sharpen activation

Run the description through these lenses:

- **Gist**: does it capture what the skill *is*?
- **Name + description pair**: does the description add signal beyond the name?
- **False positives**: will it trigger on unrelated work?
- **False negatives**: would real requests use words the description misses?
- **Overfocus**: did an example narrow the skill too much?
- **Human scan**: would Zack understand it fast in a long skills list?
- **Every word earns its place**: if a word is removed, does the description get worse?

Show the proposed name and description before drafting when the scope or trigger wording is still uncertain.

### 3. Plan the Structure

Default to the smallest shape that works:

- **SKILL.md only** for short guidance
- **references/** for long material loaded on demand
- **scripts/** for deterministic operations the model should not improvise
- **assets/** for templates or reusable artifacts

Do not add resource folders unless they earn their keep.

### 4. Draft the Skill

Write `SKILL.md` with:

- required frontmatter: `name`, `description`
- optional frontmatter only when needed: `license`, `compatibility`, `metadata`, `allowed-tools`, `disable-model-invocation`
- concise body focused on domain-specific knowledge, workflow order, and decision criteria

Good skill body shape:

- what the skill is for
- how to start
- step order or decision rubric
- when to read references or run scripts
- expected deliverable

Do not pad with obvious general advice Pi already knows.

### 5. Adapt External Skills Minimally

When adapting a Claude Code skill or similar:

- keep the useful workflow and heuristics
- replace toolchain and path assumptions only
- remove `STARTER_CHARACTER` patterns unless Zack explicitly wants that behavior
- replace Claude-specific install paths and commands with Pi equivalents
- convert repo-level `CLAUDE.md` guidance into skill content only if it is truly skill-specific
- keep progressive disclosure: short `SKILL.md`, heavier detail in `references/`

Translation map:

- `~/.claude/skills/` → `~/.pi/agent/skills/`
- project `.claude/skills/` → project `.pi/skills/`
- Claude restart guidance → Pi `/reload` or relaunch
- Claude-only workflow helpers → Pi-native commands or plain file operations

### 6. Review Hard

Check:

- description triggers on the right requests
- body stays lean
- references are mentioned from `SKILL.md`
- facts live in one place instead of duplicated everywhere
- scripts have clear usage examples
- the skill improves behavior instead of just restating common sense

If the new skill overlaps heavily with an existing one, propose merging or replacing instead of stacking confusion.

### 7. Install and Test

Put the finished skill in one of Pi's supported locations. Usually:

- `~/.pi/agent/skills/<skill-name>/`
- project-local `.pi/skills/<skill-name>/`

Then test with the lightest loop:

```bash
pi --no-skills --skill /path/to/skill
```

Explicit invocation:

```text
/skill:skill-name
```

After edits, reload Pi with:

```text
/reload
```

## Deliverable

Produce:

- the skill directory and files
- a short rationale for the chosen trigger wording
- brief test instructions
- any important tradeoffs or known gaps
