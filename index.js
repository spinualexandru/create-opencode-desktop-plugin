#!/usr/bin/env node
// create-opencode-desktop-plugin: scaffolds an OpenCode Desktop GUI plugin.
// Usage: bun create opencode-desktop-plugin [directory] [options]

import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"
import { createInterface } from "node:readline/promises"
import { fileURLToPath } from "node:url"

const TEMPLATE = path.join(path.dirname(fileURLToPath(import.meta.url)), "template")

// Versions the template is tested with.
const VERSIONS = {
  "@opencode/plugin": "^2.6.4",
  "@types/node": "^26.6.12",
  typescript: "^7.1.2",
}

// The GUI plugin contract the template targets (plugin.toml `contract`).
const CONTRACT = "1.22"

// Ids of the plugins OpenCode Desktop bundles. An installed plugin cannot take one.
const BUILTIN_IDS = new Set([
  "browser",
  "btw",
  "context",
  "debug",
  "details",
  "file",
  "goal",
  "media",
  "microsoft-office",
  "pairing",
  "review",
  "rune-ui",
  "sources",
  "ssh",
  "terminal",
  "updater",
  "usage",
  "wsl",
])

const HELP = `
Create an OpenCode Desktop GUI plugin.

Usage
  bun create opencode-desktop-plugin [directory] [options]

Options
  --name <name>     npm package name (default: from the directory)
  --id <id>         plugin id used by plugin.toml, commands, contracts, and the server part
                    (default: from the name)
  --title <title>   display name in the app (default: from the id)
  --description <d> package description
  --no-server       skip the server part (src/index.ts) and its RPC
  --no-app          skip the GUI's app half (gui/app.ts: shared contract, native menu item)
  --no-install      do not run "bun install"
  --force           write into a non-empty directory
  -y, --yes         accept defaults without prompting
  -h, --help        show this help
`

function parseArgs(argv) {
  const args = { server: true, app: true, install: true, force: false, yes: false, positional: [] }
  const takesValue = new Set(["name", "id", "title", "description"])

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]

    if (arg === "-h" || arg === "--help") args.help = true
    else if (arg === "-y" || arg === "--yes") args.yes = true
    else if (arg === "--force") args.force = true
    else if (arg === "--no-server") args.server = args.serverSet = false
    // --no-main is the 0.1 name, from when this half was the Electron main process.
    else if (arg === "--no-app" || arg === "--no-main") args.app = args.appSet = false
    else if (arg === "--no-install") args.install = false
    else if (arg.startsWith("--")) {
      const [key, inline] = arg.slice(2).split(/=(.*)/s)

      if (!takesValue.has(key)) fail(`Unknown option: ${arg}`)
      const value = inline ?? argv[++i]
      if (value === undefined) fail(`Missing value for --${key}`)
      args[key] = value
    } else args.positional.push(arg)
  }

  return args
}

function fail(message) {
  console.error(`\x1b[31merror\x1b[0m ${message}`)
  process.exit(1)
}

// "My Cool Thing" -> "my-cool-thing"
function slugify(text) {
  return text
    .toLowerCase()
    .replace(/^@[^/]+\//, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function idFromName(name) {
  const id = slugify(name)
    .replace(/^opencode-/, "")
    .replace(/-?(opencode-)?(desktop-|gui-)?plugin$/, "")

  return id || "my-plugin"
}

function titleFromId(id) {
  return id
    .split("-")
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ")
}

function validateName(name) {
  if (!/^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/.test(name)) return "is not a valid npm package name"
  if (name.length > 214) return "is too long"
}

// plugin.toml: `^[a-z][a-z0-9-]{0,63}$`.
function validateId(id) {
  if (!/^[a-z][a-z0-9-]*$/.test(id)) return "must be lowercase letters, digits, and dashes, starting with a letter"
  if (id.length > 64) return "must be at most 64 characters"
  if (id === "opencode" || id.startsWith("opencode-")) return "must not use the reserved opencode namespace"
  if (BUILTIN_IDS.has(id)) return "is the id of a plugin OpenCode Desktop bundles"
}

// Escapes text for a double-quoted JSON, TOML, or JavaScript string (without the quotes).
function quoted(text) {
  return JSON.stringify(text).slice(1, -1)
}

// Reads answers from a line iterator, which buffers lines that arrive before a question is asked (pasted input).
function createAsker() {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: false })
  const lines = rl[Symbol.asyncIterator]()

  const ask = async (text) => {
    process.stdout.write(text)
    const next = await lines.next()

    if (next.done) fail("Input ended before every question was answered.")
    return next.value.trim()
  }

  return { ask, close: () => rl.close() }
}

async function prompt(asker, question, fallback, validate) {
  for (;;) {
    const answer = (await asker.ask(`\x1b[36m?\x1b[0m ${question} \x1b[2m(${fallback})\x1b[0m `)) || fallback
    const error = validate?.(answer)

    if (!error) return answer
    console.log(`  \x1b[31m${answer} ${error}\x1b[0m`)
  }
}

async function confirm(asker, question, fallback) {
  const answer = (await asker.ask(`\x1b[36m?\x1b[0m ${question} \x1b[2m(${fallback ? "Y/n" : "y/N"})\x1b[0m `)).toLowerCase()

  return answer ? answer.startsWith("y") : fallback
}

// Applies feature conditionals and replaces tokens.
// Line directives: a line that is only `// #if x` (also in .json templates), `{/* #if x */}`, `/* #if x */`,
// `<!-- #if x -->`, or `# #if x` (TOML), with #else and #endif; `!x` negates.
// Inline: `<!-- #if x -->text<!-- #endif -->` within one line.
function render(source, features, tokens) {
  const enabled = (flag) => (flag.startsWith("!") ? !features[flag.slice(1)] : !!features[flag])
  const directive =
    /^\s*(?:\/\/\s*#(if|else|endif)\b\s*(!?\w+)?|\{\/\*\s*#(if|else|endif)\b\s*(!?\w+)?\s*\*\/\}|\/\*\s*#(if|else|endif)\b\s*(!?\w+)?\s*\*\/|<!--\s*#(if|else|endif)\b\s*(!?\w+)?\s*-->|#\s+#(if|else|endif)\b\s*(!?\w+)?)\s*$/
  const stack = []
  const out = []

  for (const line of source.split("\n")) {
    const match = line.match(directive)

    if (match) {
      const kind = match[1] ?? match[3] ?? match[5] ?? match[7] ?? match[9]
      const flag = match[2] ?? match[4] ?? match[6] ?? match[8] ?? match[10]

      if (kind === "if") stack.push({ active: enabled(flag) })
      else if (kind === "else") stack[stack.length - 1].active = !stack[stack.length - 1].active
      else stack.pop()
      continue
    }
    if (stack.every((s) => s.active)) out.push(line)
  }

  return out
    .join("\n")
    .replace(/<!--\s*#if\s+(!?\w+)\s*-->(.*?)<!--\s*#endif\s*-->/g, (_, flag, text) => (enabled(flag) ? text : ""))
    .replace(/__([A-Z_]+)__/g, (whole, key) => tokens[key] ?? whole)
}

// Files that only exist with a feature.
const FEATURE_FILES = {
  "src/index.ts": "server",
  "src/rpc.ts": "server",
  "tsconfig.json": "server",
  "gui/app.ts": "app",
}

function walk(dir, base = dir) {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry)

    return statSync(full).isDirectory() ? walk(full, base) : [path.relative(base, full).split(path.sep).join("/")]
  })
}

function packageJson({ name, description, features }) {
  const exports = {}

  if (features.server) exports["."] = "./src/index.ts"
  // OpenCode Desktop loads the GUI folder as source: the export must point at its plugin.toml.
  exports["./gui-experimental"] = "./gui/plugin.toml"

  const plugin = { "@opencode/plugin": VERSIONS["@opencode/plugin"] }
  const typecheck = features.server ? "tsc -p gui && tsc -p ." : "tsc -p gui"

  return {
    name,
    version: "0.1.0",
    description,
    type: "module",
    keywords: ["opencode", "opencode-plugin", "opencode-desktop"],
    exports,
    files: features.server ? ["src", "gui"] : ["gui"],
    scripts: {
      typecheck,
      prepublishOnly: typecheck,
    },
    // The server part imports @opencode/plugin at run time. The GUI only uses its types and
    // schema: OpenCode Desktop provides @opencode/plugin and @opencode/ui to GUI code itself.
    ...(features.server ? { dependencies: plugin } : {}),
    devDependencies: {
      ...(features.server ? {} : plugin),
      ...(features.server ? { "@types/node": VERSIONS["@types/node"] } : {}),
      typescript: VERSIONS.typescript,
    },
  }
}

function hasBun() {
  return spawnSync("bun", ["--version"], { stdio: "ignore" }).status === 0
}

async function main() {
  const args = parseArgs(process.argv.slice(2))

  if (args.help) {
    console.log(HELP)
    return
  }

  const interactive = !args.yes && process.stdin.isTTY && process.stdout.isTTY
  const asker = interactive ? createAsker() : undefined

  try {
    let directory = args.positional[0]
    if (!directory) directory = asker ? await prompt(asker, "Project directory:", "my-opencode-plugin") : "my-opencode-plugin"

    const target = path.resolve(directory)
    const base = slugify(path.basename(target)) || "my-opencode-plugin"

    const name = args.name ?? (asker ? await prompt(asker, "Package name:", base, validateName) : base)
    const nameError = validateName(name)
    if (nameError) fail(`Package name "${name}" ${nameError}`)

    const fallbackId = idFromName(name)
    const id = args.id ?? (asker ? await prompt(asker, "Plugin id:", fallbackId, validateId) : fallbackId)
    const idError = validateId(id)
    if (idError) fail(`Plugin id "${id}" ${idError}. Pass another with --id.`)

    const fallbackTitle = titleFromId(id)
    const title = args.title ?? (asker ? await prompt(asker, "Display title:", fallbackTitle) : fallbackTitle)

    let server = args.server
    let app = args.app
    if (asker && args.serverSet === undefined)
      server = await confirm(asker, "Include a server part with an RPC the GUI calls?", true)
    if (asker && args.appSet === undefined)
      app = await confirm(asker, "Include an app half (shared contract, native menu item)?", true)

    const description = args.description ?? `${title}: an OpenCode Desktop GUI plugin.`

    if (existsSync(target) && readdirSync(target).length > 0 && !args.force) {
      const overwrite = asker ? await confirm(asker, `${directory} is not empty. Write into it anyway?`, false) : false
      if (!overwrite) fail(`${directory} is not empty. Pass --force to write into it.`)
    }

    asker?.close()

    // `async`: the panel has a button that waits on another part.
    const features = { server, app, async: server || app }
    // *_STR tokens go inside double-quoted JSON, TOML, or JavaScript strings.
    const tokens = {
      PLUGIN_ID: id,
      CONTRACT,
      TITLE: title,
      TITLE_STR: quoted(title),
      DESCRIPTION: description,
      DESCRIPTION_STR: quoted(description),
      PACKAGE_NAME: name,
      PLUGIN_DIR: target.split(path.sep).join("/"),
    }

    mkdirSync(target, { recursive: true })

    for (const file of walk(TEMPLATE)) {
      const feature = FEATURE_FILES[file]
      if (feature && !features[feature]) continue

      const output = file === "_gitignore" ? ".gitignore" : file
      const destination = path.join(target, output)

      mkdirSync(path.dirname(destination), { recursive: true })
      writeFileSync(destination, render(readFileSync(path.join(TEMPLATE, file), "utf8"), features, tokens))
    }

    writeFileSync(
      path.join(target, "package.json"),
      JSON.stringify(packageJson({ name, description, features }), null, 2) + "\n",
    )

    console.log(`\n\x1b[32m✔\x1b[0m Created ${title} in ${target}`)
    console.log(`  plugin id: ${id}`)
    console.log(`  parts: gui window half${app ? " + app half" : ""}${server ? " + server part" : ""}\n`)

    let installed = false
    if (args.install) {
      if (hasBun()) {
        console.log("Installing dependencies with bun…\n")
        installed = spawnSync("bun", ["install"], { cwd: target, stdio: "inherit" }).status === 0
        if (!installed) console.log("\x1b[33mwarn\x1b[0m Install failed; run it yourself below.")
      } else {
        console.log("\x1b[33mwarn\x1b[0m bun was not found; install dependencies yourself.")
      }
    }

    const cd = path.relative(process.cwd(), target) || "."
    console.log(`
Next steps:

  cd ${cd}${installed ? "" : "\n  bun install"}
  bun run typecheck

There is nothing to build: OpenCode Desktop loads gui/ as source. Add the plugin to your
global OpenCode config (~/.config/opencode/opencode.jsonc):

  {
    "plugins": ["${tokens.PLUGIN_DIR}"]
  }

OpenCode Desktop asks you to enable it, and asks again whenever its files change. After an
edit, use Reload in Settings > Extensions > Plugins, or start the app with --plugin-hot to
reload on save. Docs: https://opencode.ai/v2/docs/build/plugins/gui
`)
  } finally {
    asker?.close()
  }
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)))
