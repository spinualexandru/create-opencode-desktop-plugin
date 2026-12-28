---
name: create-opencode-desktop-plugin
description: Scaffold, extend, or migrate OpenCode Desktop GUI plugins with create-opencode-desktop-plugin. Use for Desktop panels, commands and slash entries, titlebar items, settings, app-wide contracts, native menu items, server RPC called from the GUI, or porting an Electron GUI plugin to gui/plugin.toml.
---

# Create an OpenCode Desktop plugin

## 1. Choose where the feature runs

Use the [OpenCode Desktop GUI guide](https://opencode.ai/docs/build/plugins/gui) for host behavior. Read [Scaffolder options](references/scaffolder.md) for what this generator produces. If the target Desktop release is known, check its supported GUI contract against the generated `gui/plugin.toml` and the installed SDK schema before using new APIs.

| Feature | Part | Scaffold options |
| --- | --- | --- |
| Session panel, command, titlebar item, settings, window-local UI state | Window (`gui/init.ts`) | `--no-app --no-server` |
| State shared by windows, native menu bar item, process-wide Desktop integration | Window + app (`gui/app.ts`) | `--no-server` |
| Backend work on the OpenCode server, or server tools and hooks | Window + server (`src/`) | `--no-app` |
| Both a native app feature and server work | Window + app + server | Both optional parts are on by default |

## 2. Scaffold or inspect

- **New plugin:** Pick a target directory, plugin ID, and display title. Run `bun create opencode-desktop-plugin my-plugin --yes` with the flags selected above. If you are working from a checkout of the generator, use its local `node ./index.js` instead. Scaffold into a new or empty directory so you do not overwrite project files.
- **Existing plugin:** Read its `package.json`, GUI manifest, and relevant entrypoints. Edit the existing parts in place and preserve public IDs, settings, and RPC shapes unless the task calls for changing them. For a legacy Electron bundle, follow [the migration notes](references/development.md#port-a-legacy-electron-gui-plugin).
- Keep `exports["./gui-experimental"]` pointing to `./gui/plugin.toml`. OpenCode Desktop loads the GUI source directly. Use the generated `gui/tsconfig.json` for GUI types and a separate server typecheck when `src/` is present.

## 3. Implement the feature

If the user wants a layout or flow preview in OpenCode chat, see the [Rune UI mockup example](examples/rune-ui-mockup.md). The running plugin's interface is implemented with `@opencode/ui`.

Read [Desktop API patterns](references/desktop-api.md) for contribution wiring, render invalidation, storage, and the difference between app contracts and server RPC. Start from the closest example:

- [Window-only session panel](examples/session-panel.md): customize the panel using session props, an event handler, and reactive window state.
- [App contract](examples/app-contract.md): call a process-wide API from a window command and handle a missing provider.
- [Server RPC](examples/server-rpc.md): change a panel's RPC end to end, including validation, implementation, and call site.

Keep renders synchronous. Use host UI nodes, translate visible copy through `I18n`, and declare only capabilities used by the feature. Remove any generated demo contributions that the requested plugin replaces.

## 4. Verify the plugin

Run `bun run typecheck`. Check that the manifest entries and package exports resolve to files. Follow [Development and verification](references/development.md) to load the plugin, exercise the requested UI and integration, and diagnose loading failures. Report typechecking and live Desktop checks separately.

## Use this skill in OpenCode

Copy this entire directory to `.opencode/skills/create-opencode-desktop-plugin` for one project, or to `~/.config/opencode/skills/create-opencode-desktop-plugin` for all projects. You can also add the repository's `skills` directory to the `skills` array in `opencode.json(c)`. Invoke it with `@create-opencode-desktop-plugin`.
