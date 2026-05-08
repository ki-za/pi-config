# Pi Skill Guidelines

Use this as the Pi-specific grounding layer when creating or adapting a skill.

## Core Principles

- **Conciseness**: include only domain knowledge, workflow, and tool usage Pi is unlikely to infer well.
- **Progressive disclosure**: keep frontmatter lean, `SKILL.md` focused, and long material in `references/`.
- **Activation lives in frontmatter**: Pi chooses whether to load the skill from `description`, not from the body.
- **Context beats brittle directives**: explain why a workflow matters when judgment is required.

## Required Format

A Pi skill is a directory containing `SKILL.md`.

Required frontmatter:

```yaml
---
name: my-skill
description: What it does + when to use it.
---
```

Rules:

- directory name must equal `name`
- `name` length: 1-64 chars
- lowercase letters, digits, hyphens only
- no leading, trailing, or repeated hyphens

Useful optional frontmatter:

- `license`
- `compatibility`
- `metadata`
- `allowed-tools`
- `disable-model-invocation`

## Supported Locations

Pi can load skills from:

- `~/.pi/agent/skills/`
- `~/.agents/skills/`
- `.pi/skills/`
- `.agents/skills/` in the current project tree
- `skills/` inside a Pi package
- settings-provided skill paths
- `--skill <path>`

Pi also discovers direct root `.md` files in `~/.pi/agent/skills/` and `.pi/skills/`, but a directory with `SKILL.md` is the safest, most portable form.

## Recommended Structure

```text
my-skill/
├── SKILL.md
├── scripts/      # optional executables
├── references/   # optional docs read on demand
└── assets/       # optional templates or assets
```

Add folders only when they provide real value.

## Writing SKILL.md

Aim for:

- a sharp frontmatter description
- a concise body with order, criteria, and tradeoffs
- explicit directions for when to read references or use scripts

Practical ceiling: around 500 lines. Split long content into references.

## Resource Guidance

### scripts/

Use scripts for deterministic work the model should not improvise. In `SKILL.md`, show how to call them and what they return.

### references/

Use references for long docs, schemas, examples, or background material. `SKILL.md` must tell Pi when to read each file. Prefer direct links from `SKILL.md` to the actual file; avoid deep indirection.

### assets/

Use assets for templates, boilerplate, or files copied into final output. They usually do not need to be loaded into context.

## Validation and Testing

Useful checks:

```bash
pi --no-skills --skill /path/to/my-skill
```

Explicit invocation:

```text
/skill:my-skill
```

After changes:

```text
/reload
```

Pi warns on common validation issues but still loads many imperfect skills. Missing `description` is the main hard failure. If two skills share the same name, Pi keeps the first one it finds.

## Adaptation Notes for Claude-Code Skills

Most Claude skills map cleanly to Pi. Usual changes:

- remove or ignore `STARTER_CHARACTER`
- replace `.claude/skills` paths with Pi skill locations
- replace Claude-specific restart/install instructions with Pi equivalents
- keep good trigger wording, resource layout, and progressive disclosure patterns
- rewrite only the parts tied to Claude tooling or conventions

## Heuristic: What Earns a Skill?

A skill earns its token cost when it provides at least one of these:

- domain knowledge Pi will not reliably know
- a careful workflow or decision sequence
- a script/resource contract Pi should follow exactly
- trigger wording that helps the right context load at the right time

If none apply, plain conversation may be better than a skill.
