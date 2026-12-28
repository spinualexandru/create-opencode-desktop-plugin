# App example: show Desktop information from a window command

**Request:** “Add a command in the palette that shows the app version and how many Desktop windows are open.”

Keep the app half and omit the server part:

```sh
bun create opencode-desktop-plugin desktop-info --yes --no-server
```

The scaffold's `gui/app.ts` already provides a `NativeApi` under `desktop-info` and counts calls across windows. Reuse that contract. Add this type import to `gui/init.ts`:

```ts
import type { NativeApi } from "./app"
```

Add this code inside the `defineWindow` callback, after the `I18n` and `Toast` services are initialized:

```ts
const native = ctx.GetService("Contracts").Use("desktop-info")

ctx.AddCommand({
  id: "app-info",
  title: I18n.T("command.app-info"),
  group: I18n.T("title"),
  run: () => {
    const api = native.Get() as NativeApi | null
    if (!api) {
      Toast.Info(I18n.T("title"), I18n.T("panel.app.missing"))
      return
    }

    Toast.Info(I18n.T("title"), I18n.T("panel.app.info", api.info()))
  },
})
```

Merge `"command.app-info": "Show Desktop information"` into `gui/locales/en.json`. The remaining strings are already in the app-enabled scaffold. If you use another plugin ID, use the same contract ID as `Contracts.Provide` in `gui/app.ts`.

Run `bun run typecheck`, then run **Show Desktop information** from the command palette in two windows. The toast should show the same open-window count in both and an increasing call count. No server RPC or extra capability is needed.
