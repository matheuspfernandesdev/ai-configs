#!/usr/bin/env node
// Preflight for the video workflow. Checks this machine and prints the fix for anything missing.
// It never installs or updates anything: the director shows the fix and asks the user first.
//
//   node tools/doctor.mjs [--quick]      --quick skips starting the HyperFrames CLI
import { spawnSync } from "node:child_process";
import { existsSync, statfsSync } from "node:fs";
import { dirname, join } from "node:path";
import { HF_LAUNCHER, ROOT, TTS_PYTHON, loadConfig, main, printJson, semverGte } from "./lib/common.mjs";
import { readKey } from "./lib/openrouter.mjs";

const KEY_VAR = loadConfig().openrouter.key_env;
const isWindows = process.platform === "win32";

function exec(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", windowsHide: true, timeout: 600_000, ...options });
  return { ok: !result.error && result.status === 0, stdout: result.stdout ?? "", stderr: result.stderr ?? "", status: result.status };
}

function toolVersion(command) {
  const result = exec(command, ["-version"]);
  if (!result.ok) return null;
  const match = /version\s+n?(\d+)(?:\.(\d+))?/i.exec(result.stdout);
  return match ? { major: Number(match[1]), text: result.stdout.split(/\r?\n/)[0] } : { major: 0, text: result.stdout.split(/\r?\n/)[0] };
}

function pythonInfo() {
  for (const command of isWindows ? ["python", "py"] : ["python3", "python"]) {
    const result = exec(command, ["--version"]);
    const match = /Python\s+(\d+\.\d+\.\d+)/.exec(`${result.stdout}${result.stderr}`);
    if (result.ok && match) return { command, version: match[1] };
  }
  return null;
}

main(() => {
  const config = loadConfig();
  const quick = process.argv.includes("--quick");
  const checks = [];
  const add = (name, ok, { required = true, detail = "", fix = null } = {}) => checks.push({ name, ok, required, detail, fix });

  const nodeOk = semverGte(process.versions.node, config.requirements.node_min);
  add("Node.js", nodeOk, {
    detail: `${process.versions.node} (precisa ${config.requirements.node_min}+)`,
    fix: nodeOk
      ? null
      : isWindows
        ? "winget upgrade --id OpenJS.NodeJS.22 -e --accept-source-agreements --accept-package-agreements"
        : "instale o Node 22.19+ (nvm, fnm ou instalador oficial)",
  });

  if (isWindows) {
    const npx = join(dirname(process.execPath), "node_modules", "npm", "bin", "npx-cli.js");
    const found = existsSync(npx);
    add("npx", found, { detail: found ? "ok" : "npx-cli.js nao encontrado ao lado do node", fix: found ? null : "reinstale o Node.js com npm" });
  }

  for (const tool of ["ffmpeg", "ffprobe"]) {
    const version = toolVersion(tool);
    const ok = Boolean(version && version.major >= config.requirements.ffmpeg_min_major);
    add(tool, ok, {
      detail: version ? version.text : "nao encontrado no PATH",
      fix: ok ? null : isWindows ? `winget ${version ? "upgrade" : "install"} --id Gyan.FFmpeg -e --accept-source-agreements --accept-package-agreements` : "instale o FFmpeg 6+",
    });
  }

  const launcher = existsSync(HF_LAUNCHER);
  add("Launcher HyperFrames", launcher, {
    detail: launcher ? "skills instaladas" : "skill hyperframes ausente em ~/.kiro/skills",
    fix: launcher
      ? null
      : "npx skills add heygen-com/hyperframes --agent kiro-cli --skill hyperframes hyperframes-cli hyperframes-registry media-use --copy -y",
  });

  if (nodeOk && existsSync(HF_LAUNCHER) && !quick) {
    const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: "1", DO_NOT_TRACK: "1", HYPERFRAMES_SKIP_SKILLS: "1" };
    for (const name of Object.keys(env)) if (/^(OPENROUTER|HEYGEN)/i.test(name)) delete env[name];
    const result = exec(process.execPath, [HF_LAUNCHER, "--cli-version", config.hyperframes.cli_version, "doctor", "--json"], { cwd: ROOT, env });
    let report = null;
    try {
      const start = result.stdout.indexOf("{");
      report = JSON.parse(result.stdout.slice(start));
    } catch {
      report = null;
    }
    add(`HyperFrames CLI ${config.hyperframes.cli_version}`, Boolean(report), {
      detail: report ? "executa" : `falhou: ${(result.stderr || result.stdout).trim().split(/\r?\n/).slice(-3).join(" | ")}`,
      fix: report ? null : "confira a internet (o npm baixa o CLI na primeira vez) e rode de novo",
    });
    const chrome = report?.checks?.find((check) => /chrome/i.test(check.name));
    if (chrome) add("Chrome para render", chrome.ok, { detail: chrome.detail, fix: chrome.ok ? null : chrome.hint ?? null });
  }

  const python = pythonInfo();
  const pythonOk = Boolean(python && semverGte(python.version, config.requirements.python_min) && !semverGte(python.version, "3.14.0"));
  add("Python 3.10-3.13 (narracao local)", pythonOk, {
    required: false,
    detail: python ? python.version : "nao encontrado",
    fix: pythonOk ? null : "winget install --id Python.Python.3.12 -e",
  });
  const venvReady = existsSync(TTS_PYTHON) && exec(TTS_PYTHON, ["-c", "import kokoro_onnx, soundfile"]).ok;
  add("Kokoro (narracao local gratis)", venvReady, {
    required: false,
    detail: venvReady ? `instalado em ${TTS_PYTHON}` : "nao instalado; so e preciso quando o plano tem narracao Kokoro",
    fix: venvReady ? null : "node tools/setup-tts.mjs",
  });

  const hasKey = Boolean(readKey(config));
  add(`Chave ${KEY_VAR}`, hasKey, {
    required: false,
    detail: hasKey
      ? "definida (valor nao exibido). Credito: node tools/generate.mjs key"
      : "nao definida: sem ela nao ha video, imagem, voz nem musica por IA",
    fix: hasKey ? null : "o usuario salva a chave (README.md, secao Chave do OpenRouter)",
  });

  try {
    const stats = statfsSync(ROOT);
    const freeGb = Math.round(((stats.bavail * stats.bsize) / 1024 ** 3) * 10) / 10;
    const ok = freeGb >= config.requirements.disk_free_gb_min;
    add("Espaco em disco", ok, {
      required: false,
      detail: `${freeGb} GB livres (recomendado ${config.requirements.disk_free_gb_min}+)`,
      fix: ok ? null : "libere espaco no disco do workspace",
    });
  } catch {
    // statfs is unavailable on some file systems; the check is informational.
  }

  const ok = checks.filter((check) => check.required).every((check) => check.ok);
  printJson({
    ok,
    checks,
    next: ok
      ? "ambiente pronto"
      : "mostre ao usuario o que falhou e o comando de correcao; execute so depois do sim dele",
  });
  if (!ok) process.exitCode = 1;
});
