# Window-only example: session details panel

**Request:** “Add a Desktop side panel that shows the current session ID and working directory on demand.”

Start with a window-only scaffold:

```sh
bun create opencode-desktop-plugin session-inspector --yes --no-app --no-server
```

In `gui/init.ts`, change the panel's render registration to `render: createPanel(ctx)`. Keep the generated `id: "main"` so the toggle command and titlebar item still open it. Replace `gui/panel.ts` with:

```ts
import ui from "@opencode/ui"

export function createPanel(ctx: WindowContext) {
  const I18n = ctx.GetService("I18n")
  const changed = ctx.CreateSignal()
  let expanded = false

  I18n.Changed.Connect(() => changed.Fire())

  return (view: View, props: PanelProps) =>
    view.Memo("session-details", JSON.stringify([props.sessionId, props.directory, changed.Version()]), () =>
      ui.col({ w: "full", pad: 16, gap: 12 }, [
        ui.button({
          text: I18n.T(expanded ? "panel.hideDetails" : "panel.showDetails"),
          onPress: view.Handler(() => {
            expanded = !expanded
            changed.Fire()
          }),
        }),
        ...(expanded
          ? [
              ui.text(I18n.T("panel.sessionId", { id: props.sessionId }), { selectable: true }),
              ui.text(I18n.T("panel.session", { directory: props.directory }), {
                color: "text-weak",
                selectable: true,
              }),
            ]
          : []),
      ]),
    )
}
```

Merge these strings into `gui/locales/en.json`. The scaffold already has `panel.session`.

```json
{
  "panel.description": "Inspect the current session",
  "panel.showDetails": "Show session details",
  "panel.hideDetails": "Hide session details",
  "panel.sessionId": "Session ID: {{id}}"
}
```

The expanded state is shared by this panel's renders in one window and resets on reload. It needs no manifest store or capability. Run `bun run typecheck`, then open the panel from the side panel's **+** menu. Expand it, verify both fields match the session, and switch to another session and reopen the panel to check that it uses the new props.
