# Rune UI example: mock up the session details panel in chat

**Request:** “Show me what the panel looks like collapsed and expanded before building it.”

Use the [OpenCode `rune-ui` skill](https://github.com/spinualexandru/opencode/blob/dev/packages/desktop/skills/rune-ui/SKILL.md) for the full outline grammar. OpenCode Desktop can render a `ui` fence in a chat reply as a native mockup. Use documented parts and indent children by two spaces.

```ui
row
  box Collapsed
    title Session details
    button {primary} Show session details
  arrow
  box Expanded
    title Session details
    button Hide session details
    kv Session ID: ses_example
    kv Working directory: /work/demo
```

To check a saved outline or Markdown reply with a Desktop build that supports the checker:

```sh
opencode-desktop --check-ui - < reply.md
```

The outline illustrates labels and layout. Its buttons do not call the plugin. To build the working panel, follow the [session panel example](session-panel.md), which registers it with `ctx.AddPanel` and wires `@opencode/ui` controls to plugin state.
