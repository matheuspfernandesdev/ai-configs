#!/usr/bin/env node
// Runs the pinned HyperFrames CLI for one video under this workflow's rules:
// only local, free commands; telemetry off; no provider keys in its environment;
// numbered renders with automatic checks and one frame per scene for review.
//
//   node tools/hf.mjs <id> <hyperframes command> [args...]
//   node tools/hf.mjs <id> sync-assets          copies assets/user/ and assets/gen/ into the composition
//   node tools/hf.mjs <id> sfx [<name> ...]      copies bundled sound effects (default: the ones the plan uses)
//   node tools/hf.mjs <id> synth                 renders the plan's synthesized sound effects (free, local)
// A successful render also writes the plan's output.variants (e.g. 9:16) next to it.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  HF_LAUNCHER,
  SFX_DIR,
  TTS_PYTHON,
  UserError,
  addEvent,
  approvalIsValid,
  bundledSfxNames,
  checkId,
  loadConfig,
  loadPlan,
  loadState,
  main,
  now,
  printJson,
  rel,
  saveState,
  semverGte,
  videoPaths,
} from "./lib/common.mjs";
import { SIZE_PRESETS } from "./lib/validate.mjs";
import { extractFrame, probeMedia } from "./lib/media.mjs";
import { synthItems } from "./lib/items.mjs";

const ALLOWED = new Set([
  "init",
  "info",
  "compositions",
  "timeline",
  "docs",
  "lint",
  "check",
  "snapshot",
  "keyframes",
  "compare",
  "audio",
  "measure",
  "catalog",
  "add",
  "media-treatment",
  "grade-compare",
  "remove-background",
  "tts",
  "transcribe",
  "beats",
  "normalize-audio",
  "render",
  "doctor",
  "browser",
  "clean",
  "history",
  "capture",
  "models",
  "media-use",
]);

const BLOCKED = {
  auth: "conta HeyGen fica fora deste fluxo (libera recursos pagos)",
  cloud: "render na nuvem e pago",
  lambda: "render na AWS e pago",
  cloudrun: "render no Google Cloud e pago",
  share: "publica o video fora desta maquina",
  publish: "publica o video fora desta maquina",
  upgrade: "a versao do CLI e fixada em config/video-workflow.json",
  skills: "as skills sao atualizadas pelo usuario",
  events: "telemetria desligada",
  feedback: "telemetria desligada",
  usage: "consulta ao plano HeyGen fica fora deste fluxo",
  memory: "as preferencias ficam no plano do video",
  open: "app desktop fica fora deste fluxo",
  "catch-up": "app desktop fica fora deste fluxo",
  present: "apresentacao ao vivo fica fora deste fluxo",
  preview: "abre um servidor local; a conferencia e feita por snapshot e pelos quadros do render",
};

// Workflow commands that are not HyperFrames commands.
const CUSTOM = new Set(["sync-assets", "sfx", "synth"]);

// Commands that make sense outside a production run (planning and help).
const ANY_STATUS = new Set(["doctor", "docs", "catalog", "capture", "info", "compositions", "timeline"]);

// Provider credentials never reach HyperFrames: the paid path is the workflow's own gateway.
const SECRET_ENV = /^(OPENROUTER|HEYGEN|ELEVENLABS|GEMINI|GOOGLE_API_KEY|GOOGLE_GENAI|GOOGLE_APPLICATION_CREDENTIALS|OPENAI|ANTHROPIC|REPLICATE|FAL|AWS)/i;

function childEnv(config) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !SECRET_ENV.test(name)));
  env.HYPERFRAMES_SKIP_SKILLS = "1";
  env.HYPERFRAMES_NO_UPDATE_CHECK = "1";
  if (existsSync(TTS_PYTHON)) env.HYPERFRAMES_PYTHON = TTS_PYTHON;
  if (!config.hyperframes.telemetry) {
    env.HYPERFRAMES_NO_TELEMETRY = "1";
    env.DO_NOT_TRACK = "1";
  }
  return env;
}

function runCli(config, cwd, args) {
  const result = spawnSync(process.execPath, [HF_LAUNCHER, "--cli-version", config.hyperframes.cli_version, ...args], {
    cwd,
    env: childEnv(config),
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.error) throw result.error;
  return result;
}

function checkArgs(command, args) {
  for (const arg of args) {
    if (/heygen/i.test(arg)) throw new UserError(`"${arg}": provedores HeyGen ficam fora deste fluxo`);
    if (arg === "--provider" || arg.startsWith("--provider=")) throw new UserError("--provider nao e permitido: so ferramentas locais");
    if (arg === "--describe" || arg.startsWith("--describe=")) throw new UserError("--describe envia quadros a uma API externa");
    if (arg === "--include-outside-files") throw new UserError("--include-outside-files executa scripts de fora do projeto");
  }
  if (command === "media-use") {
    if (args[0] !== "resolve") throw new UserError("media-use: so o subcomando resolve (local). generate e pago");
    if (!args.includes("--local-only")) args.push("--local-only");
  }
  if (command === "preview" && args.some((arg) => arg === "--publish" || arg.startsWith("--share"))) {
    throw new UserError("preview: publicar fica fora deste fluxo");
  }
  return args;
}
function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true })
    .map((entry) => String(entry))
    .filter((entry) => statSync(join(dir, entry)).isFile())
    .map((entry) => entry.split("\\").join("/"));
}

function syncAssets(paths) {
  if (!existsSync(paths.composition)) throw new UserError("composition/ nao existe: rode init");
  // fs.cpSync crashes Node 22 on Windows when the path has accents (this workspace does), so copy file by file.
  const copied = [];
  for (const [source, folder] of [
    [paths.userAssets, "user"],
    [paths.genAssets, "gen"],
  ]) {
    for (const file of listFiles(source)) {
      if (folder === "gen" && file.startsWith("attempts/")) continue;
      const destination = join(paths.composition, "assets", folder, file);
      mkdirSync(dirname(destination), { recursive: true });
      copyFileSync(join(source, file), destination);
      copied.push(`assets/${folder}/${file}`);
    }
  }
  return copied;
}

function copySfx(paths, names, plan) {
  const available = bundledSfxNames();
  const wanted = names.length > 0 ? names : [...new Set(plan.scenes.flatMap((scene) => (scene.sfx ?? []).filter((sfx) => (sfx.source ?? "bundled") === "bundled").map((sfx) => sfx.name)))];
  const target = join(paths.composition, "assets", "sfx");
  mkdirSync(target, { recursive: true });
  const copied = [];
  for (const name of wanted) {
    if (!available.includes(name)) throw new UserError(`efeito "${name}" nao existe. Disponiveis: ${available.join(", ")}`);
    copyFileSync(join(SFX_DIR, `${name}.mp3`), join(target, `${name}.mp3`));
    copied.push(`assets/sfx/${name}.mp3`);
  }
  return copied;
}

/** Free sound design made locally with FFmpeg: sub-bass drops and hits, noise risers, silence. */
function synthesize(paths, plan) {
  const made = [];
  for (const item of synthItems(plan)) {
    const spec = item.spec;
    const d = Number(spec.duration_s);
    const freqs = Array.isArray(spec.freq_hz) ? spec.freq_hz : spec.freq_hz !== undefined ? [spec.freq_hz] : [];
    let source;
    if (spec.recipe === "sub_drop") {
      const [f1, f2] = [freqs[0] ?? 60, freqs[1] ?? freqs[0] ?? 32];
      const k = 3 / Math.max(d, 0.1);
      source = `aevalsrc='0.9*sin(2*PI*(${f2}*t+(${f1}-${f2})*(1-exp(-${k}*t))/${k}))*exp(-1.2*t/${d})':s=48000:d=${d}`;
    } else if (spec.recipe === "sub_hit") {
      const f = freqs[0] ?? 45;
      source = `aevalsrc='0.95*sin(2*PI*${f}*t)*exp(-4*t/${d})*min(1,t*80)':s=48000:d=${d}`;
    } else if (spec.recipe === "noise_riser") {
      source = `anoisesrc=d=${d}:color=pink:amplitude=0.5:sample_rate=48000`;
    } else {
      source = `anullsrc=r=48000:cl=stereo:d=${d}`;
    }
    const filters = ["aformat=channel_layouts=stereo"];
    if (spec.recipe === "noise_riser") filters.push("highpass=f=300", `afade=t=in:st=0:d=${d}:curve=exp`, "volume=14dB", "alimiter=limit=0.89", `afade=t=out:st=${Math.max(d - 0.05, 0)}:d=0.05`);
    if (spec.recipe === "sub_drop" || spec.recipe === "sub_hit") filters.push("lowpass=f=180", `afade=t=out:st=${Math.max(d - 0.08, 0)}:d=0.08`);
    const out = join(paths.composition, item.file);
    mkdirSync(dirname(out), { recursive: true });
    const result = spawnSync(
      "ffmpeg",
      ["-v", "error", "-y", "-f", "lavfi", "-i", source, "-af", filters.join(","), "-t", String(d), "-c:a", "pcm_s16le", out],
      { encoding: "utf8", windowsHide: true },
    );
    if (result.status !== 0) throw new UserError(`synth ${item.id} falhou: ${result.stderr?.slice(-300)}`);
    made.push(item.file);
  }
  return made;
}

/** Derived sizes (e.g. 9:16 from 16:9): the whole frame over a blurred fill, or a crop. */
function makeVariant(file, variant, out) {
  const { width: w, height: h } = variant;
  const filter =
    variant.fit === "crop"
      ? `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}:(iw-${w})*${variant.focus_x ?? 0.5}:(ih-${h})/2,setsar=1`
      : `[0:v]split=2[s1][s2];[s1]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=24:2,eq=brightness=-0.12[bg];[s2]scale=${w}:${h}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1`;
  const args = ["-v", "error", "-y", "-i", file];
  if (variant.fit === "crop") args.push("-vf", filter);
  else args.push("-filter_complex", filter);
  args.push("-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", out);
  const result = spawnSync("ffmpeg", args, { encoding: "utf8", windowsHide: true });
  return result.status === 0 ? null : (result.stderr ?? "").slice(-300);
}

function render(id, config, args) {
  for (const arg of args) {
    if (/^(-o|--output|--out|--format|--start|--end|-c|--composition)(=|$)/.test(arg)) {
      throw new UserError(`${arg}: o wrapper decide saida, formato e trecho. Para olhar um momento, use snapshot --at`);
    }
  }
  const plan = loadPlan(id);
  const state = loadState(id);
  const paths = videoPaths(id);
  if (!existsSync(join(paths.composition, "index.html"))) {
    throw new UserError(`composition/index.html nao existe: rode node tools/hf.mjs ${id} init`);
  }
  mkdirSync(paths.renders, { recursive: true });
  const lock = join(paths.renders, ".render.lock");
  if (existsSync(lock)) {
    let holder = null;
    try {
      holder = JSON.parse(readFileSync(lock, "utf8"));
      process.kill(holder.pid, 0);
    } catch (error) {
      if (error?.code !== "EPERM") holder = null;
    }
    if (holder) {
      throw new UserError(`um render deste video esta rodando (pid ${holder.pid}, desde ${holder.at}). Espere ele terminar; o resultado fica em plan.mjs status ${id}`);
    }
  }
  writeFileSync(lock, JSON.stringify({ pid: process.pid, at: now() }), "utf8");
  process.on("exit", () => rmSync(lock, { force: true }));
  const max = config.limits.max_renders_per_version;
  if (state.production.renders >= max) {
    throw new UserError(`limite de ${max} renders nesta versao do plano. Termine com BLOCKED e explique o que falta.`);
  }
  const name = `v${String(state.renders.length + 1).padStart(3, "0")}`;
  mkdirSync(paths.renders, { recursive: true });
  const file = join(paths.renders, `${name}.mp4`);

  state.production.renders += 1;
  addEvent(state, "render_started", { name, version: plan.version });
  saveState(id, state);

  const started = Date.now();
  let result;
  try {
    result = runCli(config, paths.composition, ["render", ...args, "-o", file]);
  } catch (error) {
    result = { status: 1 };
    console.error(`render nao iniciou: ${error.message}`);
  }
  const seconds = Math.round((Date.now() - started) / 1000);
  const failures = [];
  let info = null;
  if (result.status !== 0) failures.push(`render terminou com codigo ${result.status}`);
  if (!existsSync(file) || statSync(file).size === 0) failures.push("arquivo de saida vazio ou ausente");
  else {
    info = probeMedia(file);
    if (!info) failures.push("ffprobe nao conseguiu ler o video");
  }
  if (info) {
    const { width, height, fps, duration_s } = plan.output;
    if (info.width !== width || info.height !== height) failures.push(`resolucao ${info.width}x${info.height}, plano pede ${width}x${height}`);
    if (Math.abs((info.fps ?? 0) - fps) > 0.01) failures.push(`fps ${info.fps}, plano pede ${fps}`);
    if (Math.abs((info.duration_s ?? 0) - duration_s) > Math.max(2 / fps, 0.1)) failures.push(`duracao ${info.duration_s} s, plano pede ${duration_s} s`);
    const needsAudio = plan.audio?.narration?.enabled || plan.audio?.music?.enabled;
    if (needsAudio && !info.has_audio) failures.push("o plano tem narracao ou musica, mas o video nao tem audio");
  }

  const framesDir = join(paths.renders, `${name}-frames`);
  const frames = [];
  if (info) {
    mkdirSync(framesDir, { recursive: true });
    const landscape = (info.width ?? 0) >= (info.height ?? 0);
    for (const scene of plan.scenes) {
      const at = Math.min(Number(scene.start_s) + Number(scene.duration_s) / 2, Math.max((info.duration_s ?? 0) - 0.05, 0));
      const out = join(framesDir, `${scene.id}.jpg`);
      if (extractFrame(file, at, out, landscape)) frames.push({ scene: scene.id, at_s: Math.round(at * 100) / 100, file: rel(out) });
      else failures.push(`nao foi possivel extrair o quadro de ${scene.id}`);
    }
  }

  const variants = [];
  if (info && failures.length === 0) {
    for (const variant of plan.output.variants ?? []) {
      const out = join(paths.renders, `${name}-${variant.name}.mp4`);
      const problem = makeVariant(file, variant, out);
      const probe = problem ? null : probeMedia(out);
      const issues = [];
      if (problem) issues.push(`ffmpeg: ${problem}`);
      else if (!probe || probe.width !== variant.width || probe.height !== variant.height) issues.push("tamanho errado na versao derivada");
      let frame = null;
      if (probe) {
        const mid = join(framesDir, `${variant.name}.jpg`);
        if (extractFrame(out, Math.max((probe.duration_s ?? 1) / 2, 0), mid, variant.width >= variant.height)) frame = rel(mid);
      }
      variants.push({ name: variant.name, path: rel(out), ok: issues.length === 0, failures: issues, frame });
    }
  }

  const fresh = loadState(id);
  const record = {
    name,
    path: rel(file),
    plan_version: plan.version,
    plan_matches_approval: approvalIsValid(fresh, plan),
    args,
    at: now(),
    render_seconds: seconds,
    probe: info,
    checks: { ok: failures.length === 0, failures },
    frames_dir: info ? rel(framesDir) : null,
    frames,
    variants,
  };
  fresh.renders.push(record);
  addEvent(fresh, "rendered", { name, ok: record.checks.ok });
  saveState(id, fresh);
  printJson({
    ok: record.checks.ok,
    render: name,
    file: record.path,
    probe: info,
    failures,
    frames,
    variants,
    renders_left: max - fresh.production.renders,
    next: record.checks.ok
      ? "abra cada quadro e confira os criterios qa do plano"
      : "corrija a causa antes de renderizar de novo; cada render conta no limite",
  });
  if (!record.checks.ok) process.exitCode = 1;
}

main(() => {
  const [id, command, ...rest] = process.argv.slice(2);
  if (!id || !command) {
    throw new UserError("uso: node tools/hf.mjs <id> <comando HyperFrames> [args]. Ex.: node tools/hf.mjs meu-video check --json");
  }
  checkId(id);
  const config = loadConfig();
  if (!semverGte(process.versions.node, config.requirements.node_min)) {
    throw new UserError(`Node ${process.versions.node} e antigo; o HyperFrames pede ${config.requirements.node_min}+. Rode node tools/doctor.mjs`);
  }
  if (!existsSync(HF_LAUNCHER)) throw new UserError(`launcher do HyperFrames nao encontrado em ${rel(HF_LAUNCHER)}`);
  if (BLOCKED[command]) throw new UserError(`"${command}" bloqueado: ${BLOCKED[command]}`);
  if (!ALLOWED.has(command) && !CUSTOM.has(command)) throw new UserError(`"${command}" nao esta na lista de comandos permitidos`);

  const args = checkArgs(command, [...rest]);
  const paths = videoPaths(id);
  if (!existsSync(paths.dir)) throw new UserError(`video "${id}" nao existe: crie com node tools/plan.mjs new ${id}`);

  if (!ANY_STATUS.has(command)) {
    const plan = loadPlan(id);
    const state = loadState(id);
    if (state.status !== "PRODUCING") {
      throw new UserError(`"${command}" so roda durante a producao (situacao atual: ${state.status}). O produtor abre com plan.mjs start`);
    }
    if (!approvalIsValid(state, plan)) throw new UserError("o plano mudou depois da aprovacao: pare com BLOCKED");
  }

  if (command === "sync-assets") return printJson({ ok: true, files: syncAssets(paths) });
  if (command === "sfx") return printJson({ ok: true, files: copySfx(paths, args, loadPlan(id)) });
  if (command === "synth") return printJson({ ok: true, files: synthesize(paths, loadPlan(id)) });

  if (command === "init") {
    if (existsSync(paths.composition)) throw new UserError("composition/ ja existe: altere o projeto existente");
    const plan = loadPlan(id);
    const preset = SIZE_PRESETS[`${plan.output.width}x${plan.output.height}`];
    if (!preset) throw new UserError(`tamanho ${plan.output.width}x${plan.output.height} sem preset no HyperFrames`);
    const result = runCli(config, paths.dir, ["init", "composition", "--non-interactive", "--skip-skills", "--resolution", preset]);
    if (result.status !== 0 || !existsSync(join(paths.composition, "index.html"))) {
      process.exitCode = result.status || 1;
      throw new UserError("init falhou: veja a saida acima");
    }
    const files = syncAssets(paths);
    // The scaffold's agent notes tell agents to run `npx hyperframes`; this workflow runs tools/hf.mjs instead.
    for (const note of ["AGENTS.md", "CLAUDE.md"]) rmSync(join(paths.composition, note), { force: true });
    const state = loadState(id);
    addEvent(state, "composition_created", { preset, user_assets: files.length });
    saveState(id, state);
    printJson({
      ok: true,
      composition: rel(paths.composition),
      user_assets: files,
      next: `node tools/plan.mjs spec ${id}`,
    });
    return;
  }

  if (command === "render") return render(id, config, args);

  const cwd = command === "capture" || !existsSync(paths.composition) ? paths.dir : paths.composition;
  const result = runCli(config, cwd, [command, ...args]);
  process.exitCode = result.status ?? 1;
});
