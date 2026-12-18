import { Plugin } from "@opencode/plugin"
import { Hello } from "./rpc.ts"

const TITLE = "__TITLE_STR__"

// Server part: runs in the OpenCode server. Keep its id the same as the id in gui/plugin.toml;
// a "-__PLUGIN_ID__" entry in `plugins` turns the plugin off.
export default Plugin.define({
  id: "__PLUGIN_ID__",
  async setup(ctx) {
    // The GUI calls this with Server.RpcAsync("__PLUGIN_ID__", "greet", { name }).
    await ctx.rpc.register(Hello, {
      greet: async (input) => {
        const { name } = input as { name: string }

        return { text: `${name}, from the ${TITLE} server part (OpenCode ${ctx.app.version}).` }
      },
    })
  },
})
