#!/usr/bin/env node
// Checks that validate catches the usual plan mistakes:  node tools/test/validate.test.mjs
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, loadConfig, readJson } from "../lib/common.mjs";
import { validatePlan } from "../lib/validate.mjs";

const config = loadConfig();
const codeBase = readJson(join(ROOT, "templates", "plan.example.json"));
const aiBase = readJson(join(ROOT, "templates", "plan.example-ai.json"));
const videoDir = mkdtempSync(join(tmpdir(), "plan-test-"));

// [name, base, mutate, expected]: expected 0 = valid, N = at least N errors
const cases = [
  ["exemplo em codigo valido", codeBase, (p) => p, 0],
  ["exemplo com IA valido", aiBase, (p) => p, 0],
  ["cenas nao somam a duracao", codeBase, (p) => { p.output.duration_s = 25; }, 1],
  ["inicio fora de sequencia", codeBase, (p) => { p.scenes[2].start_s = 9; }, 1],
  ["narracao que nao cabe", codeBase, (p) => { p.scenes[3].narration = "Se faltar alguma das tres perguntas antes de marcar a reuniao, mande um e-mail curto para todo mundo agora mesmo."; }, 1],
  ["ai_video sem generation", codeBase, (p) => { p.scenes[0].mode = "ai_video"; }, 1],
  ["clipe que nao cobre a cena", aiBase, (p) => { p.scenes[1].generation.duration_s = 4; }, 1],
  ["clipe coberto com camera lenta", aiBase, (p) => { p.scenes[1].generation.duration_s = 4; p.scenes[1].generation.use = { speed: 0.6 }; }, 0],
  ["first_frame inexistente", aiBase, (p) => { p.scenes[1].generation.first_frame = "logo"; }, 1],
  ["video sem resolucao", aiBase, (p) => { delete p.scenes[2].generation.resolution; }, 1],
  ["efeito gerado sem prompt", aiBase, (p) => { delete p.scenes[0].sfx[0].prompt; }, 1],
  ["receita de sintese invalida", aiBase, (p) => { p.scenes[1].sfx[0].recipe = "explosao"; }, 1],
  ["musica gerada sem prompt", aiBase, (p) => { delete p.audio.music.prompt; }, 1],
  ["versao vertical invalida", aiBase, (p) => { p.output.variants[0].fit = "esticar"; }, 1],
  ["efeito inexistente", codeBase, (p) => { p.scenes[0].sfx = [{ name: "explosao", at_s: 1 }]; }, 1],
  ["fonte nao embutida", codeBase, (p) => { p.look.fonts.body.family = "Comic Sans"; }, 1],
  ["material inexistente", codeBase, (p) => { p.brief.user_assets = [{ id: "logo", path: "assets/user/logo.png", kind: "logo" }]; }, 1],
  ["material fora de assets/user", codeBase, (p) => { p.brief.user_assets = [{ id: "logo", path: "../logo.png", kind: "logo" }]; }, 1],
  ["texto provisorio", codeBase, (p) => { p.scenes[1].visual = "TODO definir o visual desta cena com calma depois"; }, 1],
  ["palavra 'todo' em portugues", codeBase, (p) => { p.scenes[1].purpose = "o custo do problema no mes todo"; }, 0],
  ["cor invalida", codeBase, (p) => { p.look.ink = "azul"; }, 1],
  ["sem criterios de qa", codeBase, (p) => { p.scenes[0].qa = []; }, 1],
  ["legenda sem narracao", codeBase, (p) => { p.audio.narration = { enabled: false }; p.audio.captions = { enabled: true, style: "Inter 700" }; }, 1],
  ["teto acima do maximo", codeBase, (p) => { p.budget.cap_usd = 9; }, 1],
];

let failed = 0;
for (const [name, base, mutate, expected] of cases) {
  const plan = structuredClone(base);
  mutate(plan);
  const { errors, warnings } = validatePlan(plan, { id: plan.id, config, videoDir });
  const ok = expected === 0 ? errors.length === 0 : errors.length >= expected;
  if (!ok) failed += 1;
  const first = errors[0] ? ` | ${errors[0].path}: ${errors[0].message}` : warnings[0] ? ` | aviso ${warnings[0].path}: ${warnings[0].message}` : "";
  console.log(`${ok ? "ok  " : "FAIL"} ${name} (erros: ${errors.length}, avisos: ${warnings.length})${first.slice(0, 150)}`);
}
rmSync(videoDir, { recursive: true, force: true });
console.log(failed ? `${failed} falha(s)` : "todos os casos ok");
process.exitCode = failed ? 1 : 0;
