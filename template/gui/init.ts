import plugin from "@opencode/plugin"
import { createPanel } from "./panel"
import { createSettings } from "./settings"

// The window half (`entry` in plugin.toml): runs once in every OpenCode Desktop window.
// Keep setup synchronous and light. Every ctx.Add* call returns a handle, and the host withdraws
// the contribution when the window closes or the plugin reloads.
export default plugin.defineWindow((ctx) => {
  const I18n = ctx.GetService("I18n")
  const Layout = ctx.GetService("Layout")
  const Store = ctx.GetService("Store")
  const Toast = ctx.GetService("Toast")

  // Saved with the app and shared by every window. The names are listed under [[stores]] in plugin.toml.
  const greeting = Store.Value("greeting", "Hello")
  const showStatus = Store.Value("show-status", true)

  const hello = () => {
    Toast.Success(I18n.T("toast.hello", { greeting: greeting.Get() }))
  }

  // A tab in the session's side region. It is also offered in the side panel's + menu and New tab view.
  ctx.AddPanel({
    id: "main",
    title: I18n.T("panel.title"),
    description: I18n.T("panel.description"),
    icon: "logo",
    order: 50,
    mobile: { title: I18n.T("panel.title"), order: 50, kind: "menu", icon: "logo" },
    render: createPanel(ctx, { greeting, hello }),
  })

  // Published as "<plugin id>.toggle" in the command palette and Settings > Shortcuts.
  ctx.AddCommand({
    id: "toggle",
    title: I18n.T("command.toggle"),
    group: I18n.T("title"),
    section: "session",
    requiresSession: true,
    run: () => Layout.TogglePanel("main"),
  })

  // Also offered as /__PLUGIN_ID__-hello in the composer.
  ctx.AddCommand({
    id: "hello",
    title: I18n.T("command.hello"),
    group: I18n.T("title"),
    slash: { name: "__PLUGIN_ID__-hello" },
    run: hello,
  })

  // A titlebar pill that follows the stored preference; returning null hides it.
  const status = ctx.AddTitlebarItem({
    id: "status",
    show: () =>
      showStatus.Get() ? { label: I18n.T("status.label"), title: I18n.T("status.title"), icon: "logo" } : null,
    run: () => Layout.TogglePanel("main"),
  })
  showStatus.Changed.Connect(() => status.Refresh())

  // A page under Settings. `entries` makes its rows findable from settings search.
  ctx.AddSettingsPage({
    id: "settings",
    title: I18n.T("settings.title"),
    description: I18n.T("settings.description"),
    icon: "logo",
    entries: [
      { id: "__PLUGIN_ID__-greeting", title: I18n.T("settings.greeting") },
      { id: "__PLUGIN_ID__-status", title: I18n.T("settings.status"), keywords: "titlebar pill" },
    ],
    render: createSettings(ctx, { greeting, showStatus }),
  })
})
