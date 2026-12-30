// Shared helpers for the video workflow tools. No dependencies: Node 22 built-ins only.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// The workflow lives in one global folder; videos are written to the folder the agent runs in (the open workspace).
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const WORKSPACE = process.cwd();
export const VIDEOS_DIR = join(WORKSPACE, "videos");
export const CONFIG_PATH = join(ROOT, "config", "video-workflow.json");
export const CACHE_DIR = join(ROOT, ".cache");
// Skills are global too: ~/.kiro/skills.
const SKILLS_DIR = join(homedir(), ".kiro", "skills");
export const HF_LAUNCHER = join(SKILLS_DIR, "hyperframes", "scripts", "plugin-cli.mjs");
export const SFX_DIR = join(SKILLS_DIR, "media-use", "audio", "assets", "sfx");
// Isolated Python for free local narration (Kokoro). It lives outside the workspace on purpose:
// eSpeak NG opens its data with narrow-char file calls and fails on paths with accents,
// and this workspace path has them. Created by tools/setup-tts.mjs; delete the folder to undo.
const LOCAL_DATA =
  process.platform === "win32" ? process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local") : join(homedir(), ".cache");
export const TTS_VENV = join(LOCAL_DATA, "kiro-video-workflow", "venv-tts");
export const TTS_PYTHON = join(TTS_VENV, process.platform === "win32" ? "Scripts\\python.exe" : "bin/python");

/** Names of the free sound effects bundled with the media-use skill (file name without .mp3). */
export function bundledSfxNames() {
  if (!existsSync(SFX_DIR)) return [];
  return readdirSync(SFX_DIR)
    .filter((file) => file.toLowerCase().endsWith(".mp3"))
    .map((file) => file.slice(0, -4))
    .sort();
}

/** An expected failure: printed as one line, exit code 1. */
export class UserError extends Error {}

export function readJson(path) {
  let text;
  try {
    text = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
  } catch {
    throw new UserError(`arquivo nao encontrado: ${rel(path)}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new UserError(`JSON invalido em ${rel(path)}: ${error.message}`);
  }
}

/** Atomic write: a crash never leaves a half-written JSON file. */
export function writeJson(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  renameSync(tmp, path);
}

export function writeText(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, text, "utf8");
  renameSync(tmp, path);
}

export const loadConfig = () => readJson(CONFIG_PATH);

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,62}$/;

export function checkId(id) {
  if (typeof id !== "string" || !ID_PATTERN.test(id)) {
    throw new UserError(
      `id invalido: "${id ?? ""}". Use 2 a 63 caracteres: letras minusculas, numeros e hifens.`,
    );
  }
  return id;
}

export function videoPaths(id) {
  checkId(id);
  const dir = join(VIDEOS_DIR, id);
  return {
    dir,
    plan: join(dir, "plan.json"),
    state: join(dir, "state.json"),
    estimate: join(dir, "estimate.json"),
    generations: join(dir, "generations.json"),
    summary: join(dir, "PLAN.md"),
    changelog: join(dir, "CHANGELOG.md"),
    history: join(dir, "history"),
    composition: join(dir, "composition"),
    renders: join(dir, "renders"),
    userAssets: join(dir, "assets", "user"),
    genAssets: join(dir, "assets", "gen"),
  };
}

/** JSON with sorted keys, so formatting and key order never change the hash. */
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export const hashPlan = (plan) => createHash("sha256").update(canonical(plan)).digest("hex");

export const now = () => new Date().toISOString();

/** Path shown and stored in plan files: relative to the workspace, absolute when it lies outside it. */
export function rel(path) {
  const relativePath = relative(WORKSPACE, path);
  if (relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) return path;
  return relativePath.split(sep).join("/");
}

export function loadPlan(id) {
  const paths = videoPaths(id);
  if (!existsSync(paths.plan)) throw new UserError(`video "${id}" nao existe (falta ${rel(paths.plan)})`);
  return readJson(paths.plan);
}

export function loadState(id) {
  const paths = videoPaths(id);
  if (!existsSync(paths.state)) throw new UserError(`video "${id}" nao existe (falta ${rel(paths.state)})`);
  return readJson(paths.state);
}

export const saveState = (id, state) => writeJson(videoPaths(id).state, state);

export function addEvent(state, event, detail = null) {
  state.events.push({ at: now(), event, detail });
}

/** True when the approval on record was given to exactly the plan on disk. */
export function approvalIsValid(state, plan) {
  return Boolean(state.approval && state.approval.plan_hash === hashPlan(plan));
}

export function readJsonIfExists(path, fallback = null) {
  return existsSync(path) ? readJson(path) : fallback;
}

export function semverGte(have, need) {
  const parts = (text) =>
    String(text)
      .replace(/^v/, "")
      .split(/[-+]/, 1)[0]
      .split(".")
      .map((part) => Number.parseInt(part, 10) || 0);
  const [a, b] = [parts(have), parts(need)];
  for (let index = 0; index < 3; index += 1) {
    if ((a[index] ?? 0) !== (b[index] ?? 0)) return (a[index] ?? 0) > (b[index] ?? 0);
  }
  return true;
}

/** Minimal flag parser: positionals plus --name value, --name=value and boolean --name. */
export function parseArgs(argv, booleanFlags = []) {
  const positional = [];
  const flags = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") {
      positional.push(...argv.slice(index + 1));
      break;
    }
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq > 0) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const name = arg.slice(2);
        const next = argv[index + 1];
        if (booleanFlags.includes(name) || next === undefined || next.startsWith("--")) {
          flags[name] = true;
        } else {
          flags[name] = next;
          index += 1;
        }
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

export const printJson = (data) => process.stdout.write(`${JSON.stringify(data, null, 2)}\n`);

export function main(fn) {
  Promise.resolve()
    .then(fn)
    .catch((error) => {
      if (error instanceof UserError) {
        console.error(`ERRO: ${error.message}`);
        process.exitCode = 1;
      } else {
        console.error(error?.stack ?? String(error));
        process.exitCode = 2;
      }
    });
}
