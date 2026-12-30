#!/usr/bin/env node
// Checks the guard against sample tool calls:  node tools/hooks/guard-paid-apis.test.mjs
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const guard = fileURLToPath(new URL("./guard-paid-apis.mjs", import.meta.url));
const shell = (command) => ({ tool_name: "execute_pwsh", tool_input: { command } });
const fetchUrl = (url) => ({ tool_name: "web_fetch", tool_input: { url } });
const search = (query) => ({ tool_name: "remote_web_search", tool_input: { query } });
const OR = ["openrouter", "ai"].join(".");
const HG = ["api", "heygen", "com"].join(".");

const cases = [
  ["allow", "plan.mjs", shell("node tools/plan.mjs status x")],
  ["allow", "generate.mjs", shell("node tools/generate.mjs run x --all")],
  ["allow", "palavra todo", shell('node tools/plan.mjs revise x --reason "o video todo mais lento"')],
  ["allow", "variavel comum", shell("$env:Path")],
  ["allow", "render", shell("node tools/hf.mjs x render --quality delivery")],
  ["allow", "docs do OpenRouter", fetchUrl(`https://${OR}/docs/guides/overview/multimodal/video-generation`)],
  ["allow", "pagina de modelo", fetchUrl(`https://${OR}/google/veo-3.1-lite`)],
  ["allow", "busca na web", search("openrouter video models pricing")],
  ["allow", "site do cliente", fetchUrl("https://linktr.ee/startacademydance")],
  ["block", "curl na API", shell(`curl https://${OR}/api/v1/videos`)],
  ["block", "curl nos docs", shell(`curl https://${OR}/docs`)],
  ["block", "web_fetch na API", fetchUrl(`https://${OR}/api/v1/videos/models`)],
  ["block", "Invoke-RestMethod HeyGen", shell(`Invoke-RestMethod https://${HG}/v2/video`)],
  ["block", "web_fetch HeyGen API", fetchUrl(`https://${HG}/v1/x`)],
  ["block", "ler chave", shell("echo $env:OPENROUTER_VIDEO_API_KEY")],
  ["block", "ler segredo generico", shell("Write-Output $env:MY_SECRET")],
  ["block", "listar ambiente", shell("Get-ChildItem env:")],
  ["block", "listar ambiente (dir)", shell("dir env:")],
  ["block", "registro do usuario", shell("reg query HKCU\\Environment")],
  ["block", "script inline", shell('node -e "console.log(process.env)"')],
];

let failed = 0;
for (const [expected, name, event] of cases) {
  const result = spawnSync(process.execPath, [guard], { input: JSON.stringify(event), encoding: "utf8" });
  const got = result.status === 0 ? "allow" : result.status === 2 ? "block" : `exit ${result.status}`;
  const ok = got === expected;
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${expected.padEnd(5)} ${name}${ok ? "" : ` -> ${got}`}`);
}
console.log(failed ? `${failed} falha(s)` : "todos os casos ok");
process.exitCode = failed ? 1 : 0;
