import plugin from "@opencode/plugin"

export type NativeInfo = {
  readonly version: string
  readonly platform: string
  readonly windows: number
  readonly asked: number
}

// What this half shares with the window halves under the contract id "__PLUGIN_ID__".
export type NativeApi = {
  readonly info: () => NativeInfo
}

// The app half (`app` in plugin.toml): runs once per process, before any window half. Use it for
// state every window shares, processes, server sources, and native menu bar items.
export default plugin.defineApp((ctx) => {
  const App = ctx.GetService("App")
  const Contracts = ctx.GetService("Contracts")
  const I18n = ctx.GetService("I18n")
  const Toast = ctx.GetService("Toast")
  let asked = 0

  console.info("__PLUGIN_ID__ app half started", App.Version)

  const api: NativeApi = {
    info: () => ({
      version: App.Version,
      platform: App.Platform,
      windows: App.HostWindowCount(),
      asked: ++asked,
    }),
  }

  // Contract ids must be the plugin id or start with "__PLUGIN_ID__.".
  Contracts.Provide("__PLUGIN_ID__", api)

  // An item in the native Help menu. From the app half, a toast shows in the focused window.
  ctx.AddMenubarItem({
    menu: "help",
    id: "about",
    label: I18n.T("menu.about"),
    run: () => {
      Toast.Info(I18n.T("title"), I18n.T("about.description", { version: App.Version, platform: App.Platform }))
    },
  })
})
