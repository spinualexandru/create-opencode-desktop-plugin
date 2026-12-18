// Generates every feature combination, then checks, installs, and type-checks each one.
// Run with: bun test/smoke.ts
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

const cli = path.join(import.meta.dir, "..", "index.js")
const root = mkdtempSync(path.join(tmpdir(), "create-opencode-desktop-plugin-"))

type Case = { dir: string; args: string[]; id: string; server: boolean; app: boolean; title?: string }

const cases: Case[] = [
  { dir: "full", args: [], id: "full", server: true, app: true },
  { dir: "no-server", args: ["--no-server"], id: "no-server", server: false, app: true },
  { dir: "no-app", args: ["--no-app"], id: "no-app", server: true, app: false },
  { dir: "gui-only", args: ["--no-server", "--no-main"], id: "gui-only", server: false, app: false },
  {
    dir: "scoped",
    args: ["--name", "@acme/opencode-notes-plugin", "--no-server", "--title", 'Notes "Pro" \\ Edition'],
    id: "notes",
    server: false,
    app: true,
    title: 'Notes "Pro" \\ Edition',
  },
]

function run(command: string, args: string[], cwd: string) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8" })

  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed in ${cwd}\n${result.stdout}\n${result.stderr}`)
  return result.stdout
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    if (entry === "node_modules") return []
    const full = path.join(dir, entry)

    return statSync(full).isDirectory() ? files(full) : [full]
  })
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

// The parts of plugin.schema.json that a generated manifest can get wrong.
function checkManifest(target: string, test: Case) {
  const manifest = Bun.TOML.parse(readFileSync(path.join(target, "gui", "plugin.toml"), "utf8")) as Record<string, any>
  const schema = JSON.parse(
    readFileSync(path.join(target, "node_modules", "@opencode", "plugin", "gui-experimental", "plugin.schema.json"), "utf8"),
  )

  for (const key of schema.required) check(key in manifest, `plugin.toml lacks ${key}`)
  for (const key of Object.keys(manifest)) check(key in schema.properties, `plugin.toml has unknown key ${key}`)
  check(new RegExp(schema.properties.id.pattern).test(manifest.id), `plugin.toml id ${manifest.id} is invalid`)
  check(manifest.id === test.id, `plugin.toml id is ${manifest.id}, expected ${test.id}`)
  if (test.title) check(manifest.name === test.title, `plugin.toml name is ${manifest.name}`)
  check(existsSync(path.join(target, "gui", manifest.entry)), `missing entry ${manifest.entry}`)
  check(!!manifest.app === test.app, `plugin.toml app is ${manifest.app}`)
  if (manifest.app) check(existsSync(path.join(target, "gui", manifest.app)), `missing app ${manifest.app}`)
  check(
    JSON.stringify(manifest.capabilities ?? []) === JSON.stringify(test.server ? ["server-rpc"] : []),
    `plugin.toml capabilities are ${manifest.capabilities}`,
  )
  check(
    manifest.contract === schema.title.match(/contract (\d+\.\d+)/)[1],
    `plugin.toml targets contract ${manifest.contract}; the installed SDK is ${schema.title}`,
  )

  const pkg = JSON.parse(readFileSync(path.join(target, "package.json"), "utf8"))
  check(pkg.exports["./gui-experimental"] === "./gui/plugin.toml", "package.json does not export gui/plugin.toml")
  check(!!pkg.exports["."] === test.server, "package.json server export is wrong")
}

let failed = 0

for (const test of cases) {
  const target = path.join(root, test.dir)

  try {
    run("node", [cli, target, "--yes", "--no-install", ...test.args], root)

    for (const file of files(target)) {
      const text = readFileSync(file, "utf8")

      check(!/__[A-Z_]+__/.test(text), `unreplaced token in ${file}`)
      check(!/#(if|else|endif)\b/.test(text), `leftover directive in ${file}`)
      if (file.endsWith(".json") && !file.endsWith(`${path.sep}tsconfig.json`)) JSON.parse(text)
    }
    check(existsSync(path.join(target, ".gitignore")), "missing .gitignore")
    check(existsSync(path.join(target, "src", "index.ts")) === test.server, "server part present/absent wrongly")
    check(existsSync(path.join(target, "gui", "app.ts")) === test.app, "app half present/absent wrongly")
    // The desktop app loads every .json file in the plugin folder, so these must be strict JSON.
    JSON.parse(readFileSync(path.join(target, "gui", "tsconfig.json"), "utf8"))

    run("bun", ["install"], target)
    checkManifest(target, test)
    run("bun", ["run", "typecheck"], target)

    console.log(`✓ ${test.dir}`)
  } catch (error) {
    failed++
    console.error(`✗ ${test.dir}\n${error instanceof Error ? error.message : error}`)
  }
}

// Ids plugin.toml or OpenCode Desktop would reject.
for (const id of ["Bad", "a.b", "opencode-x", "terminal"]) {
  const result = spawnSync("node", [cli, path.join(root, `bad-${id}`), "--yes", "--no-install", "--id", id], {
    encoding: "utf8",
  })

  if (result.status === 0) {
    failed++
    console.error(`✗ --id ${id} was accepted`)
  } else console.log(`✓ --id ${id} rejected`)
}

if (failed) {
  console.error(`\n${failed} case(s) failed; output kept in ${root}`)
  process.exit(1)
}

rmSync(root, { recursive: true, force: true })
console.log("\nAll cases passed.")
