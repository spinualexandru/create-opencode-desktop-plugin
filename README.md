# create-opencode-desktop-plugin

Scaffold an [OpenCode Desktop](https://opencode.ai) GUI plugin, built on the experimental
[GUI plugin API](https://opencode.ai/v2/docs/build/plugins/gui) (contract `1.22`, `@opencode/plugin` 2.6).

```sh
bun create opencode-desktop-plugin my-plugin
```

`npm create opencode-desktop-plugin` and `npx create-opencode-desktop-plugin` also work.

## What you get

A plugin package whose `./gui-experimental` export points at `gui/plugin.toml`. OpenCode Desktop loads the `gui/`
folder as TypeScript source, so there is nothing to build. It includes:

- **Window half** (`gui/init.ts`, `gui/panel.ts`, `gui/settings.ts`): a side panel (also offered in the side
  panel's **+** menu), two commands (one with a `/` slash entry), a titlebar pill, a settings page backed by
  `Store.Value`, a custom SVG icon, and `locales/en.json` copy.
- **App half** (`gui/app.ts`, optional): runs once per app process, shares a contract the panel calls, and adds a
  native **Help** menu item.
- **Server part** (`src/index.ts`, `src/rpc.ts`, optional): a server plugin that registers an RPC, which the
  panel calls through `Server.RpcAsync(...)`.

It also comes with a `tsc` typecheck for both parts, using the editor types `@opencode/plugin` ships.

## Options

```
bun create opencode-desktop-plugin [directory] [options]

  --name <name>     npm package name (default: from the directory)
  --id <id>         plugin id used by plugin.toml, commands, contracts, and the server part
                    (default: from the name)
  --title <title>   display name in the app (default: from the id)
  --description <d> package description
  --no-server       skip the server part and its RPC
  --no-app          skip the GUI's app half (--no-main also works)
  --no-install      do not run "bun install"
  --force           write into a non-empty directory
  -y, --yes         accept defaults without prompting
```

The id must be lowercase letters, digits, and dashes. It cannot use the `opencode` namespace or the id of a plugin
OpenCode Desktop bundles.

## After scaffolding

```sh
cd my-plugin
bun run typecheck
```

Add the plugin directory to the **global** `~/.config/opencode/opencode.jsonc`:

```jsonc
{ "plugins": ["/absolute/path/to/my-plugin"] }
```

OpenCode Desktop asks you to enable the plugin, and asks again whenever its files change. After an edit, use
**Reload** in **Settings > Extensions > Plugins**, or start the app with `--plugin-hot` to reload on save.

## Upgrading from 0.1

0.1 generated legacy Electron plugins: a Solid + Vite bundle at `dist/gui-experimental.cjs` built with
`@opencode/plugin/gui`. OpenCode Desktop no longer loads those bundles, and `@opencode/plugin` 2.6 no longer ships
`@opencode/plugin/gui`. The GUI part is now a `gui/` folder with a `plugin.toml` manifest, a window half
(`plugin.defineWindow`), and an optional app half (`plugin.defineApp`) that replaces the Electron main process. See
[Porting from Electron](https://opencode.ai/v2/docs/build/plugins/gui#porting-from-electron) for how each legacy API maps
over. The server part is unchanged.
