---
name: hyprland
description: "Help configure and troubleshoot Hyprland itself: hyprland.conf syntax, sourced config files, binds, dispatchers, window/layer rules, monitors, input, animations, decoration, workspaces, env vars, and hyprctl validation."
---

# Hyprland Skill

Use this for direct Hyprland compositor configuration and debugging.

If the request is end-user customization on this Omarchy dotfiles system, also use the `omarchy` skill because it contains local safety rules, file layout, and restart commands.

## Start Here

1. Locate the active config entry point.
   - Usually `~/.config/hypr/hyprland.conf`.
   - In this repo, prefer `.config/hypr/` paths because the dotfiles are stowed into `$HOME`.
2. Read the relevant sourced file before editing.
   - `bindings.conf` for keybinds.
   - `monitors.conf` for displays.
   - `input.conf` for keyboard, mouse, touchpad.
   - `looknfeel.conf` for gaps, borders, blur, decoration, animations.
   - `envs.conf` for environment variables.
   - `autostart.conf` for startup apps.
3. Make the smallest targeted edit.
4. Validate with `hyprctl reload` or a narrower `hyprctl` query when Hyprland is running.

## Safety Rules

- Do not replace a whole Hyprland config when a small edit works.
- Do not invent monitor names; get them from `hyprctl monitors` or the existing config.
- Do not assume app classes; get them from `hyprctl clients` when creating window rules.
- Keep hardware-specific monitor state out of shared docs unless it is intentionally part of the user's setup.
- Prefer user config under `~/.config/hypr/`; do not edit distro or Omarchy source defaults for normal customization.

## Hyprland Syntax Reminders

```conf
# Variables
$mainMod = SUPER

# Root-level keywords
monitor = DP-1, 2560x1440@144, 0x0, 1
bind = $mainMod, Return, exec, ghostty
windowrulev2 = float, class:^(pavucontrol)$

# Sections
general {
    gaps_in = 5
    gaps_out = 10
    border_size = 2
}
```

Common bind forms:

- `bind`  normal keybind
- `bindm` mouse bind
- `binde` repeating bind while held
- `bindr` fires on release
- `bindl` works while locked

## Discovery Commands

Use these when the answer depends on live state:

```bash
hyprctl monitors          # connected monitor names, modes, positions
hyprctl clients           # window classes, titles, workspaces
hyprctl devices           # keyboards, mice, touchpads
hyprctl binds             # active binds
hyprctl getoption general:gaps_in
hyprctl reload
```

Use `hyprctl keyword <name> <value>` only for temporary live testing. Persist working changes in config files.

## Common Workflows

### Keybinds

1. Read existing binds and modifier variable.
2. Check for conflicts with `hyprctl binds` if Hyprland is running.
3. Add one bind near related actions.
4. Use dispatchers such as `exec`, `workspace`, `movetoworkspace`, `togglefloating`, `fullscreen`, `killactive`.

### Window rules

1. Run `hyprctl clients` and capture the real `class` or `title`.
2. Prefer `windowrulev2` for new rules.
3. Use anchored regex when practical: `class:^(name)$`.
4. Put rules near existing window rule blocks.

### Monitors

1. Run `hyprctl monitors` or read current `monitors.conf`.
2. Preserve known-good resolution, refresh, position, and scale unless the user asked to change them.
3. Validate with `hyprctl reload`.

### Appearance and animation

1. Edit the existing look-and-feel file rather than scattering settings.
2. Keep performance-sensitive changes modest: blur size/passes, shadows, animation curves.
3. If the user reports lag, reduce blur and animation before adding complexity.

## Expected Output

When finishing, report:

- files changed
- exact behavior changed
- validation run and result, or why validation was not possible
- any live-state assumptions, especially monitor names and window classes
