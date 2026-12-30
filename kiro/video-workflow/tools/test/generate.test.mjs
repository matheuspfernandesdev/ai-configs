#!/usr/bin/env node
// End-to-end test of tools/generate.mjs against a local mock of the OpenRouter API. No money, no network.
//   node tools/test/generate.test.mjs
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, loadConfig, readJson, videoPaths, writeJson } from "../lib/common.mjs";
import { planItems } from "../lib/items.mjs";

const ID = "zz-teste-geracao";
const fixtures = readJson(join(ROOT, "tools", "test", "fixtures-catalog.json"));
const work = mkdtempSync(join(tmpdir(), "gen-test-"));
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || !detail ? "" : ` -> ${detail}`}`);
};

// ---------------------------------------------------------------- media fixtures
const ff = (args) => spawnSync("ffmpeg", ["-v", "error", "-y", ...args], { windowsHide: true }).status === 0;
const png = join(work, "a.png");
ff(["-f", "lavfi", "-i", "color=c=teal:s=1280x720", "-frames:v", "1", png]);
const mp3 = join(work, "a.mp3");
ff(["-f", "lavfi", "-i", "sine=f=220:d=3", "-c:a", "libmp3lame", "-q:a", "4", mp3]);
const clips = {};
const clipOf = (seconds) => {
  if (!clips[seconds]) {
    const file = join(work, `clip${seconds}.mp4`);
    ff(["-f", "lavfi", "-i", `testsrc=size=1280x720:rate=24`, "-t", String(seconds), "-pix_fmt", "yuv420p", file]);
    clips[seconds] = readFileSync(file);
  }
  return clips[seconds];
};

// ---------------------------------------------------------------- mock server
const log = [];
const jobs = new Map();
let jobCount = 0;
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    const json = body ? JSON.parse(body) : null;
    log.push({ method: req.method, path: url.pathname, query: url.search, body: json, auth: req.headers.authorization ?? null });
    const send = (status, data, type = "application/json", headers = {}) => {
      res.writeHead(status, { "content-type": type, ...headers });
      res.end(type === "application/json" ? JSON.stringify(data) : data);
    };
    const p = url.pathname;
    if (req.method === "GET" && p === "/api/v1/videos/models") return send(200, { data: fixtures.video });
    if (req.method === "GET" && p === "/api/v1/audio/speech/models") return send(200, { data: fixtures.speech });
    if (req.method === "GET" && p === "/api/v1/models") {
      return send(200, {
        data: [
          { id: "bytedance-seed/seed-audio-1-0", pricing: { prompt: "0", completion: "0.0025" } },
          { id: "microsoft/mai-voice-2.1-flash", pricing: { prompt: "0.000015", completion: "0" } },
        ],
      });
    }
    if (req.method === "GET" && p === "/api/v1/images/models") return send(200, { data: fixtures.images });
    if (req.method === "GET" && p.startsWith("/api/v1/images/models/") && p.endsWith("/endpoints")) {
      return send(200, {
        endpoints: [
          {
            provider_slug: "bfl",
            supported_parameters: {
              resolution: { type: "enum", values: ["768", "1K", "2K"] },
              aspect_ratio: { type: "enum", values: ["16:9", "9:16", "1:1"] },
              seed: { type: "boolean" },
            },
            pricing: [
              { billable: "output_image", unit: "image", cost_usd: 0.008, variant: "768" },
              { billable: "output_image", unit: "image", cost_usd: 0.009, variant: "1k" },
            ],
          },
        ],
      });
    }
    if (req.method === "POST" && p === "/api/v1/images") {
      return send(200, { id: "gen-img", data: [{ b64_json: readFileSync(png).toString("base64") }], usage: { cost: 0.009 } });
    }
    if (req.method === "POST" && p === "/api/v1/videos") {
      jobCount += 1;
      const id = `job${jobCount}`;
      jobs.set(id, { polls: 0, duration: json.duration, model: json.model });
      return send(202, { id, polling_url: `http://127.0.0.1:${server.address().port}/api/v1/videos/${id}`, status: "pending" });
    }
    const jobMatch = p.match(/^\/api\/v1\/videos\/([^/]+)(\/content)?$/);
    if (req.method === "GET" && jobMatch) {
      const job = jobs.get(jobMatch[1]);
      if (!job) return send(404, { error: { message: "no job" } });
      if (jobMatch[2]) return send(200, clipOf(job.duration), "video/mp4");
      job.polls += 1;
      if (job.polls < 2) return send(200, { id: jobMatch[1], status: "in_progress" });
      return send(200, {
        id: jobMatch[1],
        status: "completed",
        generation_id: `gen-${jobMatch[1]}`,
        unsigned_urls: [`http://127.0.0.1:${server.address().port}/api/v1/videos/${jobMatch[1]}/content?index=0`],
        usage: { cost: job.duration * 0.03 },
      });
    }
    if (req.method === "POST" && p === "/api/v1/audio/speech") return send(200, readFileSync(mp3), "audio/mpeg", { "x-generation-id": "gen-tts" });
    if (req.method === "GET" && p === "/api/v1/generation") return send(200, { data: { total_cost: 0.0175 } });
    if (req.method === "POST" && p === "/api/v1/chat/completions") {
      const b64 = readFileSync(mp3).toString("base64");
      const half = Math.floor(b64.length / 8) * 4;
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write(`data: ${JSON.stringify({ id: "gen-music", choices: [{ delta: { content: "ok" } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ id: "gen-music", choices: [{ delta: { audio: { data: b64.slice(0, half) } } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ id: "gen-music", choices: [{ delta: { audio: { data: b64.slice(half) } } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ id: "gen-music", choices: [], usage: { cost: 0.08 } })}\n\n`);
      res.end("data: [DONE]\n\n");
      return;
    }
    return send(404, { error: { message: `mock: ${req.method} ${p}` } });
  });
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const env = { ...process.env, VIDEO_WORKFLOW_TEST_API: base };
const tool = (script, ...args) => {
  const result = spawnSync(process.execPath, [join(ROOT, "tools", script), ...args], { cwd: ROOT, env, encoding: "utf8", windowsHide: true, timeout: 180_000 });
  let json = null;
  try {
    json = JSON.parse(result.stdout);
  } catch {
    json = null;
  }
  return { status: result.status, json, stdout: result.stdout, stderr: result.stderr };
};
const toolAsync = (script, ...args) =>
  new Promise((resolve) => {
    import("node:child_process").then(({ spawn }) => {
      const child = spawn(process.execPath, [join(ROOT, "tools", script), ...args], { cwd: ROOT, env, windowsHide: true });
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (chunk) => (stdout += chunk));
      child.stderr.on("data", (chunk) => (stderr += chunk));
      child.on("close", (status) => {
        let json = null;
        try {
          json = JSON.parse(stdout);
        } catch {
          json = null;
        }
        resolve({ status, json, stdout, stderr });
      });
    });
  });

const paths = videoPaths(ID);
try {
  rmSync(paths.dir, { recursive: true, force: true });
  tool("plan.mjs", "new", ID, "--title", "Teste");
  const plan = readJson(join(ROOT, "templates", "plan.example-ai.json"));
  plan.id = ID;
  writeJson(paths.plan, plan);

  let r = tool("plan.mjs", "validate", ID);
  check("validate do plano com IA", r.status === 0, r.stdout.slice(0, 300));

  r = await toolAsync("generate.mjs", "estimate", ID);
  check("estimate com precos do catalogo", r.status === 0 && Math.abs(r.json.to_spend_usd - 0.4153) < 0.001, `${r.json?.to_spend_usd} ${r.stderr}`);

  r = tool("plan.mjs", "approve", ID);
  check("approve sem revisao e recusado", r.status === 1);
  tool("plan.mjs", "review", ID, "--result", "READY", "--notes", "teste");
  r = tool("plan.mjs", "approve", ID);
  check("approve dentro do teto", r.status === 0 && r.json.estimate_usd > 0, r.stderr);

  r = await toolAsync("generate.mjs", "run", ID);
  check("run fora da producao e recusado", r.status === 1 && /producao/.test(r.stderr));

  tool("plan.mjs", "start", ID);
  r = await toolAsync("generate.mjs", "run", ID);
  const ok = r.json?.results?.every((item) => item.ok);
  check("run gera imagem, 2 clipes, efeito e musica", r.status === 0 && ok && r.json.results.length === 5, `${r.stdout.slice(0, 600)} ${r.stderr.slice(0, 300)}`);
  for (const file of ["s01.png", "s02.mp4", "s03.mp4", "sfx-s01-1.mp3", "music.mp3"]) {
    check(`arquivo assets/gen/${file}`, existsSync(join(paths.genAssets, file)));
  }
  check("quadros de previa dos clipes", (r.json?.results?.find((item) => item.id === "s02")?.frames ?? []).length === 3);
  const spent = r.json?.spent_version_usd;
  check("custo real somado (0.009 + 0.18 + 0.12 + 0.0175 + 0.08)", Math.abs(spent - 0.4065) < 0.0005, String(spent));

  const videoPost = log.find((entry) => entry.method === "POST" && entry.path === "/api/v1/videos" && entry.body?.frame_images);
  check("clipe s02 usa a imagem s01 como primeiro quadro", Boolean(videoPost?.body.frame_images[0]?.image_url?.url?.startsWith("data:image/png;base64,")));
  check("chave enviada so ao servidor da API", log.every((entry) => entry.auth === null || entry.auth === "Bearer test-key"));

  const postsBefore = log.filter((entry) => entry.method === "POST").length;
  r = await toolAsync("generate.mjs", "run", ID);
  const postsAfter = log.filter((entry) => entry.method === "POST").length;
  check("segunda execucao reaproveita tudo sem pagar", r.status === 0 && postsAfter === postsBefore && r.json.results.every((item) => item.reused));

  // Resume: a job in progress is polled again, never submitted twice.
  const config = loadConfig();
  const ledger = readJson(paths.generations);
  const s03 = planItems(plan, config, paths.dir).find((item) => item.id === "s03");
  jobs.set("jobR", { polls: 0, duration: 4, model: s03.model });
  ledger.items.s03.attempts.push({
    n: 2,
    version: 1,
    hash: s03.hash,
    model: s03.model,
    seed: 1,
    status: "pending",
    estimate_usd: 0.12,
    cost_usd: null,
    job_id: "jobR",
    polling_url: `${base}/api/v1/videos/jobR`,
    file: null,
  });
  ledger.items.s03.attempts[0].status = "failed";
  writeJson(paths.generations, ledger);
  const videoPostsBefore = log.filter((entry) => entry.method === "POST" && entry.path === "/api/v1/videos").length;
  r = await toolAsync("generate.mjs", "run", ID, "--only", "s03");
  const videoPostsAfter = log.filter((entry) => entry.method === "POST" && entry.path === "/api/v1/videos").length;
  check("job em andamento e retomado sem novo pedido", r.status === 0 && videoPostsAfter === videoPostsBefore && log.some((entry) => entry.path === "/api/v1/videos/jobR"), r.stdout.slice(0, 300));

  r = await toolAsync("generate.mjs", "retry", ID, "s02", "--reason", "teste");
  check("retry gera nova tentativa com outra seed", r.status === 0 && r.json.results[0].attempt === 2);
  const lastSeed = log.filter((entry) => entry.method === "POST" && entry.path === "/api/v1/videos").at(-1)?.body?.seed;
  check("seed da nova tentativa difere", lastSeed !== undefined && lastSeed !== 21, String(lastSeed));
  r = tool("generate.mjs", "select", ID, "s02", "--attempt", "1");
  check("select volta para a tentativa 1", r.status === 0);

  // Attempt limit per item.
  r = await toolAsync("generate.mjs", "retry", ID, "s02", "--reason", "teste");
  r = await toolAsync("generate.mjs", "retry", ID, "s02", "--reason", "teste");
  check("limite de 3 tentativas por item", r.status === 1 && /limite/.test(r.stdout), r.stdout.slice(0, 200));

  // Cap: the same plan with a tiny cap is refused at approval.
  tool("plan.mjs", "finish", ID, "--result", "BLOCKED", "--note", "teste");
  tool("plan.mjs", "revise", ID, "--reason", "teto menor");
  const small = readJson(paths.plan);
  small.budget.cap_usd = 0.1;
  small.scenes[2].generation.seed = 99;
  writeJson(paths.plan, small);
  tool("plan.mjs", "validate", ID);
  r = await toolAsync("generate.mjs", "estimate", ID);
  check("estimate acusa custo acima do teto", r.status === 1 && r.json.fits === false, r.stdout.slice(0, 200));
  tool("plan.mjs", "review", ID, "--result", "READY");
  r = tool("plan.mjs", "approve", ID);
  check("approve recusa plano acima do teto", r.status === 1 && /teto/.test(r.stderr), r.stderr);

  r = tool("plan.mjs", "validate", ID);
  small.budget.cap_usd = 9;
  writeJson(paths.plan, small);
  r = tool("plan.mjs", "validate", ID);
  check("validate recusa teto acima do maximo da config", r.status === 1 && /teto maximo/.test(r.stdout));
} finally {
  server.close();
  rmSync(paths.dir, { recursive: true, force: true });
  rmSync(work, { recursive: true, force: true });
  rmSync(join(ROOT, ".cache", "openrouter-catalog.test.json"), { force: true });
}

const failed = results.filter((ok) => !ok).length;
console.log(failed ? `${failed} falha(s)` : "todos os casos ok");
process.exitCode = failed ? 1 : 0;
