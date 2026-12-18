import ui from "@opencode/ui"

interface SettingsDeps {
  readonly greeting: StoreValue<string>
  readonly showStatus: StoreValue<boolean>
}

// Builds the settings page's render callback. The rows' ids match the page's search `entries` in init.ts.
export function createSettings(ctx: WindowContext, deps: SettingsDeps) {
  const I18n = ctx.GetService("I18n")

  // A host-owned text field: typing, selection, and undo live in the host and survive a hot reload.
  const editor = ctx.CreateEditor(deps.greeting.Get())

  editor.Changed.Connect((text) => deps.greeting.Set(text))
  // Another window may change the value too.
  deps.greeting.Changed.Connect((text) => {
    if (editor.Text() !== text) editor.SetText(text)
  })

  return (view: View) =>
    view.Memo("settings", `${editor.Version()}:${deps.showStatus.Version()}`, () =>
      ui.settingsList({}, [
        ui.settingsRow(
          {
            id: "__PLUGIN_ID__-greeting",
            title: I18n.T("settings.greeting"),
            description: I18n.T("settings.greeting.description"),
          },
          ui.field({ key: "__PLUGIN_ID__-greeting-field", editor, placeholder: "Hello", w: 200 }),
        ),
        ui.settingsRow(
          {
            id: "__PLUGIN_ID__-status",
            title: I18n.T("settings.status"),
            description: I18n.T("settings.status.description"),
          },
          ui.switch({
            checked: deps.showStatus.Get(),
            onChange: view.Handler((event) => deps.showStatus.Set(event.checked === true)),
          }),
        ),
      ]),
    )
}
