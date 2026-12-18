import ui from "@opencode/ui"
// #if app
import type { NativeApi } from "./app"
// #endif

interface PanelDeps {
  readonly greeting: StoreValue<string>
  readonly hello: () => void
}

// Builds the side panel's render callback. Renders must stay synchronous.
export function createPanel(ctx: WindowContext, deps: PanelDeps) {
  const I18n = ctx.GetService("I18n")
  // #if async
  const Toast = ctx.GetService("Toast")
  // #endif
  // #if server
  const Server = ctx.GetService("Server")
  // #endif
  // #if app
  // Follows the value gui/app.ts provides. Get() is null while the app half is not running.
  const native = ctx.GetService("Contracts").Use("__PLUGIN_ID__")
  // #endif
  // #if async

  // The host cannot see writes to local variables: fire `changed` after one, and put its
  // version in the view.Memo version below.
  const changed = ctx.CreateSignal()
  let output = ""
  let busy = false

  // Async work runs in a task, never in a render.
  const run = (work: () => Promise<string>) => {
    if (busy) return
    busy = true
    changed.Fire()
    task.spawn(async () => {
      try {
        output = await work()
      } catch (error) {
        Toast.Error(String(error))
      } finally {
        busy = false
        changed.Fire()
      }
    })
  }
  // #endif
  // #if server

  // Calls the server part's RPC (src/rpc.ts). Needs capabilities = ["server-rpc"] in plugin.toml.
  const askServer = () =>
    run(async () => {
      const res = await Server.RpcAsync("__PLUGIN_ID__", "greet", { name: deps.greeting.Get() })

      if (!res.ok) throw new Error(res.error ?? `RPC failed with status ${res.status}`)
      return (res.json as { text: string }).text
    })
  // #endif
  // #if app

  // Calls a function the app half shares through its contract.
  const askApp = () =>
    run(async () => {
      const api = native.Get() as NativeApi | null

      if (!api) return I18n.T("panel.app.missing")
      return I18n.T("panel.app.info", api.info())
    })
  // #endif

  return (view: View, props: PanelProps) => {
    // #if server
    // Read reactive host values before view.Memo and put them in its version, so the memo sees them change.
    const live = Server.IsLive()
    // #endif
    const version = [
      props.sessionId,
      props.directory,
      deps.greeting.Version(),
      // #if async
      changed.Version(),
      // #endif
      // #if server
      live,
      // #endif
      // #if app
      native.Generation(),
      // #endif
    ].join(":")

    return view.Memo("panel", version, () =>
      ui.col({ w: "full", pad: 16, gap: 12 }, [
        ui.text(I18n.T("panel.title"), { size: 15, weight: "semibold" }),
        ui.text(I18n.T("panel.body"), { color: "text-weak" }),
        ui.text(I18n.T("panel.session", { directory: props.directory }), { color: "text-weak", selectable: true }),
        ui.row({ gap: 8, wrap: true }, [
          ui.button({ text: I18n.T("panel.greet"), icon: "check", variant: "contrast", onPress: view.Handler(deps.hello) }),
          // #if server
          ui.button({
            text: I18n.T("panel.server"),
            icon: "server",
            loading: busy,
            disabled: !live,
            help: live ? undefined : I18n.T("panel.offline"),
            onPress: view.Handler(askServer),
          }),
          // #endif
          // #if app
          ui.button({ text: I18n.T("panel.app"), icon: "monitor", loading: busy, onPress: view.Handler(askApp) }),
          // #endif
        ]),
        // #if async
        ...(output ? [ui.markdown({ source: output, size: "small" })] : []),
        // #endif
      ]),
    )
  }
}
