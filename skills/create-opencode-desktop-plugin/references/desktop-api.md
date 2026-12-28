# Desktop API patterns

Use the [GUI guide](https://opencode.ai/docs/build/plugins/gui) for supported contributions and capabilities. Use the installed SDK declarations to check signatures for the plugin's target contract.

## Window contributions and rendering

- In `gui/init.ts`, export `plugin.defineWindow((ctx) => { ... })` with the default import from `@opencode/plugin`. Use `ctx.GetService("Layout")` to open or toggle the registered panel. A command with local ID `toggle` is published as `<plugin-id>.toggle`; `slash.name` is the separately declared composer shortcut.
- Register contributions during setup with `ctx.AddPanel`, `ctx.AddCommand`, `ctx.AddSettingsPage`, or the appropriate `ctx.Add*` method. The host withdraws them when the half stops. Match settings search `entries` IDs to the corresponding rows.
- Build `ui.*` trees with the Desktop-hosted `@opencode/ui` and use semantic theme tokens. GUI modules import supported host modules and local files inside `gui/`. For a third-party library, check the GUI guide's bundling constraints; ordinary server-side Node imports are not available in a GUI module.
- Keep render, `show`, `label`, and `match` callbacks synchronous. Bind UI events with `view.Handler`. Start async work from handlers or `task.spawn`, and handle pending, failure, and offline states where relevant.
- Read reactive values before `view.Memo` and include the session props and versions that affect the tree in its cache key. When plain local state changes, fire a `ctx.CreateSignal()` signal and include its `.Version()` in the key. If async requests can overlap, prevent an older result from replacing a newer one.

## State and localization

- Use `Store.Memory` for reactive, unsaved window state. Use `Store.Value` for a persisted preference shared across windows, or `Store.SessionValue` for persisted per-session state. Declare each persistent store under `[[stores]]` in the manifest. Preserve existing store names when changing a plugin unless you also handle the stored data.
- For editable text, use `ctx.CreateEditor` with `ui.field`. To synchronize it with a persisted preference, subscribe to both editor and store changes and avoid writing identical text back to the editor.
- Put translated strings in flat `gui/locales/<lang>.json` catalogs. Call `I18n.T("key", { name })` with values for `{{name}}` placeholders. English is the fallback catalog.

## App contracts and server RPC

| Boundary | Provider | Caller |
| --- | --- | --- |
| Desktop app process → Desktop windows | `plugin.defineApp` in `gui/app.ts`; `Contracts.Provide(id, api)` | `Contracts.Use(id).Get()` in the window. Handle a missing provider; if the render depends on it, include the handle's `.Generation()` in the memo key |
| OpenCode server → Desktop window | `Rpc.define` in `src/rpc.ts`; `ctx.rpc.register` in the server plugin's `setup` | `Server.RpcAsync(rpcId, method, input)` with `server-rpc` in the GUI manifest |

An app contract ID must be the plugin ID or start with `<plugin-id>.`. Use type-only imports from the app module in the window when sharing its API type.

For server RPC, follow the [RPC guide](https://opencode.ai/docs/build/plugins/rpc). Define input/output schemas and an `events` map (empty if unused). Keep the RPC ID, method name, and request/response shapes consistent across the schema, handler, and GUI call. JSON Schema validates values at runtime; narrow the SDK's `unknown` values before using them. Check `res.ok` before reading `res.json`. `server-rpc` is sufficient for these calls; use broader `server-write` only for features that require it.
