#!/usr/bin/env node
// Creates the isolated Python environment for free local narration (Kokoro).
// Location: %LOCALAPPDATA%\kiro-video-workflow\venv-tts (a path without accents; see tools/lib/common.mjs).
// It installs nothing system-wide. Delete that folder to undo.
//
//   node tools/setup-tts.mjs
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { ROOT, TTS_PYTHON, TTS_VENV, UserError, main, printJson } from "./lib/common.mjs";

const PACKAGES = ["kokoro-onnx==0.6.1", "soundfile>=0.12,<1"];

function run(command, args) {
  const result = spawnSync(command, args, { cwd: ROOT, stdio: "inherit", windowsHide: true, timeout: 1_800_000 });
  return !result.error && result.status === 0;
}

function findPython() {
  const candidates = process.platform === "win32" ? [["py", ["-3"]], ["python", []]] : [["python3", []], ["python", []]];
  for (const [command, prefix] of candidates) {
    const result = spawnSync(command, [...prefix, "-c", "import sys; print('%d.%d' % sys.version_info[:2])"], {
      encoding: "utf8",
      windowsHide: true,
    });
    const version = result.status === 0 ? result.stdout.trim() : "";
    const [major, minor] = version.split(".").map(Number);
    if (major === 3 && minor >= 10 && minor <= 13) return { command, prefix, version };
  }
  return null;
}

main(() => {
  if (/[^\x20-\x7E]/.test(TTS_VENV)) {
    throw new UserError(`o caminho ${TTS_VENV} tem acentos ou caracteres especiais, e o eSpeak NG nao abre arquivos nele`);
  }
  if (!existsSync(TTS_PYTHON)) {
    const python = findPython();
    if (!python) {
      throw new UserError("precisa do Python 3.10 a 3.13 (o Kokoro ainda nao suporta 3.14). Instale com: winget install --id Python.Python.3.12 -e");
    }
    mkdirSync(dirname(TTS_VENV), { recursive: true });
    console.error(`criando ${TTS_VENV} com Python ${python.version}...`);
    if (!run(python.command, [...python.prefix, "-m", "venv", TTS_VENV])) throw new UserError("falha ao criar o ambiente Python");
  }
  console.error("instalando kokoro-onnx e soundfile...");
  if (!run(TTS_PYTHON, ["-m", "pip", "install", "--disable-pip-version-check", "--quiet", ...PACKAGES])) {
    throw new UserError("falha no pip install: confira a internet e rode de novo");
  }
  if (!run(TTS_PYTHON, ["-c", "import kokoro_onnx, soundfile"])) throw new UserError("pacotes instalados, mas o import falhou");
  printJson({ ok: true, python: TTS_PYTHON, packages: PACKAGES, undo: `apague a pasta ${TTS_VENV}` });
});
