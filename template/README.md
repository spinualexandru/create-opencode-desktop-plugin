# __TITLE__

__DESCRIPTION__

An [OpenCode Desktop](https://opencode.ai) GUI plugin, built on the experimental
[GUI plugin API](https://opencode.ai/v2/docs/build/plugins/gui) (contract `__CONTRACT__`).

> The GUI plugin API is experimental and may change between releases.

## What's inside

```
<!-- #if server -->
src/
├── index.ts            Server part: Plugin.define from @opencode/plugin (id "__PLUGIN_ID__")
└── rpc.ts              RPC contract the GUI calls with Server.RpcAsync
<!-- #endif -->
gui/                    The GUI part: "./gui-experimental" points at gui/plugin.toml
├── plugin.toml         Manifest: id, contract, entry<!-- #if app -->, app<!-- #endif --><!-- #if server -->, capabilities<!-- #endif -->, stores
├── init.ts             Window half: panel, commands, titlebar pill, settings page
├── panel.ts            The side panel's render
├── settings.ts         The settings page's render
<!-- #if app -->
├── app.ts              App half: a contract the panel uses and a Help menu item
<!-- #endif -->
├── locales/en.json     English copy, read with I18n.T
├── icons/logo.svg      A custom icon, named "logo" in this plugin
└── tsconfig.json       Editor types for the GUI part
```

There is no build step. OpenCode Desktop loads `gui/` as source: it strips the TypeScript types, turns the
`import`/`export` statements into its own modules, and runs `init.ts` once per window.
<!-- #if app -->
It runs `app.ts` once per app process, before any window.
<!-- #endif -->

## Develop

```sh
bun install
bun run typecheck
```

Add the plugin's directory to your **global** OpenCode config, `~/.config/opencode/opencode.jsonc`:

```jsonc
{
  "plugins": ["__PLUGIN_DIR__"],
}
```

OpenCode Desktop asks you to enable the plugin and lists the capabilities it requests. The approval covers its
files as they are, so it asks again after you change one. Find the plugin under **Settings > Extensions >
Plugins**, which also has a **Reload** button. Then open its panel from the side panel's **+** menu, or run
**__TITLE__** commands from the command palette.

To reload on every save, start the app with `--plugin-hot`. `opencode-desktop --plugin-dir ./gui` runs the GUI
folder for one launch without asking<!-- #if server -->; the server part still loads from your config<!-- #endif -->.
`opencode-desktop --plugin-index` lists every plugin and what it contributed.

## Scripts

| Script              | What it does                               |
| ------------------- | ------------------------------------------ |
| `bun run typecheck` | Type-checks the project with `tsc`          |

## Publish

`npm publish` type-checks first (`prepublishOnly`). Users then add the package name to `plugins` in their
`opencode.json(c)`; there is no separate GUI install step.

## Notes

- GUI code can import only `@opencode/plugin`, `@opencode/ui`, `@rune/signal`, and files inside `gui/`. To use an
  npm package, bundle it into one CommonJS file with esbuild (target `es2021`, keep `@opencode/*` and `@rune/*`
  external).
- Render callbacks (`render`, `show`, `label`, `match`) must stay synchronous. Do async work in event handlers or
  `task.spawn`, then fire a signal from `ctx.CreateSignal()` and put its `.Version()` in the `view.Memo` version.
- Use semantic color tokens such as `text-weak` or `surface-1` so the UI follows the theme.
- A privileged API fails unless its capability is listed under `capabilities` in `plugin.toml`.
- Contract ids must be the plugin id or start with `__PLUGIN_ID__.`. Commands are published as `__PLUGIN_ID__.<id>`.
- The full API: [plugin API reference](https://github.com/anomalyco/opencode/blob/dev/packages/desktop/crates/opencode-plugin-spec/docs/api.md).
