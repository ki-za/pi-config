# pi-config

Personal Pi agent configuration.

This repo is intended to be usable as a Pi config root, either cloned directly
as `~/.pi/agent` or mounted from a dotfiles repo as `.pi/agent`.

## Highlights

- Custom agent instructions and subagent roles
- On-demand Pi skills for design, review, learning, desktop config, and commits
- Extension commands and UI helpers
- Keybindings, themes, and promptsmith settings
- Lab package sources for locally modified Pi packages this config depends on
- Narrow setup script for Pi packages and extension dependencies

## Layout

```text
agents/                 Pi subagent definitions
skills/                 Pi skill definitions
extensions/             Pi extensions and commands
themes/                 Pi themes
lab/                    modified local package sources with upstream notes
AGENTS.md               main repository/agent guidance
APPEND_SYSTEM.md        appended system prompt content
settings.json           Pi package, skill, model, and UI settings
keybindings.json        Pi keybindings
promptsmith-settings.json promptsmith configuration
setup.sh                install Pi packages and extension deps
```

## Lab packages

Some `settings.json` entries point at `./lab/...` packages. These are included
because this config depends on local modifications.

Each lab package records its upstream in `SOURCE.md`. No guarantee is made that
the local copy matches upstream.

## Setup

```sh
./setup.sh
```

`setup.sh` is intentionally narrow. It installs Pi packages and extension
dependencies only. It does not manage secrets, auth files, runtime sessions, or
machine bootstrap.

## Private and runtime data

This repo excludes private/runtime/generated Pi state such as auth files,
sessions, caches, crash logs, run history, dependency folders, and build output.
