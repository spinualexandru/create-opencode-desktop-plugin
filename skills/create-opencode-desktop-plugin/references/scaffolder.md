# Scaffolder options

## Commands

Use the published initializer from a directory where you want the new project:

```sh
bun create opencode-desktop-plugin focus-panel --yes --no-app --no-server
npm create opencode-desktop-plugin -- focus-panel --yes --no-app --no-server
```

These are alternatives. From a checkout of `create-opencode-desktop-plugin`, use the checked-out generator:

```sh
node ./index.js /absolute/path/to/focus-panel --yes --no-app --no-server --no-install
```

The initializer runs on Node 18 or later. It attempts dependency installation with Bun, even when invoked via npm. With `--no-install`, install dependencies separately before typechecking.

| Flag | Behavior |
| --- | --- |
| `--name <name>` | npm package name, including optional scope; defaults to a slug from the target directory |
| `--id <id>` | Stable identifier for the manifest, command namespace, and generated app contract/server RPC; by default derived from the package name |
| `--title <title>` | Display name, by default derived from the ID |
| `--description <text>` | Package and manifest description |
| `--no-app` | Omit `gui/app.ts`, its manifest entry, and the panel's app contract call. `--no-main` is an alias |
| `--no-server` | Omit `src/`, the root server `tsconfig.json`, the root package export, and the sample `server-rpc` capability and call |
| `--no-install` | Skip dependency installation |
| `-y`, `--yes` | Accept defaults without interactive prompts |
| `--force` | Write into a non-empty directory, overwriting colliding files. Old files absent from the new variant can remain |

IDs must start with a lowercase ASCII letter, use only lowercase letters, digits, or hyphens, and be at most 64 characters. `opencode`, IDs beginning with `opencode-`, and bundled plugin IDs (for example `terminal` and `browser`) are reserved. If the derived ID is rejected, pass an explicit `--id`.

## Output map

| Path | Role |
| --- | --- |
| `package.json` | Exports `./gui-experimental` as `./gui/plugin.toml`; also exports `.` as `./src/index.ts` when the server part is included |
| `gui/plugin.toml` | GUI ID, display metadata, contract, entrypoints, capabilities, and named persistent stores |
| `gui/init.ts` | Registers the side panel, two commands (one with a slash entry), titlebar pill, and settings page |
| `gui/panel.ts` and `gui/settings.ts` | Render callbacks for the panel and settings page |
| `gui/locales/en.json` and `gui/icons/logo.svg` | Default translated copy and plugin icon |
| `gui/tsconfig.json` | Extends `@opencode/plugin/gui-experimental/tsconfig.json`; keep it strict JSON because the GUI loader reads JSON files inside `gui/` |
| `gui/app.ts` | Optional app half: shared contract and native Help menu item |
| `src/index.ts`, `src/rpc.ts`, and `tsconfig.json` | Optional server plugin, RPC definition, and server typecheck |

The GUI editor types come from `@opencode/plugin`; the Desktop host provides `@opencode/plugin` and `@opencode/ui` at GUI runtime. In a GUI-only package, `@opencode/plugin` is a development dependency. With a server part, it is a runtime dependency as well.

This scaffold emits GUI contract `1.23` with `@opencode/plugin` `^2.7.0` at the time of writing. The public GUI guide may show another contract (it listed `1.22` when checked). For the selected scaffold version, inspect `gui/plugin.toml` and `node_modules/@opencode/plugin/gui-experimental/plugin.schema.json`. Verify the target host supports that contract and the APIs you use. Lowering the manifest version alone does not make newer API calls work on an older host.
