# Server example: show the connected server's version

**Request:** “Add a panel button that reports the OpenCode server version.”

Keep the server part and omit the app half:

```sh
bun create opencode-desktop-plugin server-inspector --yes --no-app
```

On this fresh scaffold, replace the sample greeting RPC with `version`. If adapting an existing published plugin, add the new method alongside any RPC methods clients still use.

Replace `src/rpc.ts`:

```ts
import { Rpc } from "@opencode/plugin/rpc"

export const ServerInfo = Rpc.define({
  id: "server-inspector",
  methods: {
    version: {
      input: { type: "object", additionalProperties: false },
      output: {
        type: "object",
        properties: { version: { type: "string" } },
        required: ["version"],
        additionalProperties: false,
      },
    },
  },
  events: {},
})
```

Replace `src/index.ts`:

```ts
import { Plugin } from "@opencode/plugin"
import { ServerInfo } from "./rpc.ts"

export default Plugin.define({
  id: "server-inspector",
  async setup(ctx) {
    await ctx.rpc.register(ServerInfo, {
      version: async () => ({ version: ctx.app.version }),
    })
  },
})
```

In `gui/panel.ts`, replace `askServer` with the following. Keep the existing `run` helper and the server button's loading and offline states.

```ts
const askServer = () =>
  run(async () => {
    const res = await Server.RpcAsync("server-inspector", "version", {})
    if (!res.ok) throw new Error(res.error ?? I18n.T("panel.server.error"))

    const data = res.json
    if (!data || typeof data !== "object" || !("version" in data) || typeof data.version !== "string") {
      throw new Error(I18n.T("panel.server.error"))
    }

    return I18n.T("panel.server.version", { version: data.version })
  })
```

Merge the following into `gui/locales/en.json`, replacing the existing `panel.server` label. The scaffold's `capabilities = ["server-rpc"]` already covers this call.

```json
{
  "panel.server": "Check server version",
  "panel.server.version": "OpenCode server version: {{version}}",
  "panel.server.error": "Could not read the OpenCode server version."
}
```

Run `bun run typecheck`. Load the package through `plugins` so both the server and GUI parts start. Click **Check server version** and confirm the result is from the connected server. When the server is offline the button should be disabled; if the request fails while connected, the panel's existing error toast should appear and the button should leave its loading state.
