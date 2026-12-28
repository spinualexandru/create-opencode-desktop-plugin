# Development and verification

## Load and check

From the generated plugin directory:

```sh
bun install
bun run typecheck
```

Install dependencies if the scaffold did not already do so. The generated script checks `gui/` and, when present, the root server project. There is no required GUI build step.

Add the **package directory** (the directory with `package.json`) to `plugins` in the global `~/.config/opencode/opencode.json(c)` or the active local project's `opencode.json(c)`. Merge the entry into the existing configuration:

```jsonc
{
  "plugins": ["/absolute/path/to/my-plugin"]
}
```

With Desktop's own server selected, approve the plugin under **Settings > Extensions > Plugins** and exercise its contribution in the relevant session, menu, or settings screen. Approval is tied to the plugin's files, so source edits can require approval again. Use that page's **Reload** button after an edit, or launch Desktop with `--plugin-hot` for reload on save.

For one launch, `opencode-desktop --plugin-dir ./gui` loads a trusted GUI folder directly. It does not configure the server part. Use the regular package configuration to exercise server RPC. `opencode-desktop --plugin-index` lists loaded plugins, their state, and their contributions.

| Symptom | Check |
| --- | --- |
| Plugin missing or disabled | Configured path is the package directory; `./gui-experimental` resolves to `gui/plugin.toml`; the contract and manifest entries are supported; the plugin is approved |
| Contribution is absent | `ctx.Add*` runs in the intended half; the panel or command's session requirements are met; its local ID matches the `Layout` call |
| Panel or settings are stale | The render reads the relevant reactive state and the `view.Memo` key changes when that state changes |
| App contract has no provider | The manifest points to the app entry; the app half starts; `Provide` and `Use` use the same contract ID |
| Server RPC fails | The connected server loads the package's server part; the GUI has `server-rpc`; the RPC ID, method and schemas agree with the call |

For distribution, run `npm pack --dry-run` and check that `gui/plugin.toml`, source, locales, icons, and any server sources are listed. Test the packaged plugin on the target Desktop release. Users install both parts through one `plugins` entry. Export `./rpc` only if other packages need to import the RPC definition directly.

## Port a legacy Electron GUI plugin

Generator `0.1` produced a Solid/Vite bundle at `dist/gui-experimental.cjs` and used `@opencode/plugin/gui`. Current Desktop loads `gui/plugin.toml` and source files instead. Use the [Electron porting table](https://opencode.ai/docs/build/plugins/gui#porting-from-electron) and:

1. Generate a reference scaffold in a separate directory. Keep the existing package and plugin IDs for a compatible upgrade.
2. Replace the old GUI export with `./gui/plugin.toml`. Move per-window contributions to `plugin.defineWindow` and rebuild Solid/DOM UI as host `ui.*` nodes.
3. If there was an Electron main-process bridge, decide whether the work belongs in `plugin.defineApp` plus `Contracts.Provide`/`Use`, or in the OpenCode server. Declare any needed capabilities in the manifest.
4. Preserve established server exports and RPC contracts if they are still valid for the target server version. Port settings and stored data deliberately; declaring a new `Store.Value` does not transfer legacy data.
5. Once the source GUI loads and its behavior is verified, remove Electron-only build wiring that the package no longer needs.
