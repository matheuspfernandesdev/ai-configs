#!/usr/bin/env node
// The only way this workflow spends money: AI video, images, narration, sound effects and music
// through OpenRouter, limited by the plan's approval and the per-video cap.
//
//   node tools/generate.mjs key                         is there a key, and how much credit is left
//   node tools/generate.mjs models --type video|image|speech|music [--max 0.06]
//   node tools/generate.mjs estimate <id>               checks every paid item and writes estimate.json
//   node tools/generate.mjs run <id> [--only s01,s02] [--dry-run]
//   node tools/generate.mjs retry <id> <item> --reason "..."
//   node tools/generate.mjs select <id> <item> --attempt N
//   node tools/generate.mjs status <id>
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import {
  UserError,
  approvalIsValid,
  hashPlan,
  loadConfig,
  loadPlan,
  loadState,
  main,
  now,
  parseArgs,
  printJson,
  readJsonIfExists,
  rel,
  videoPaths,
  writeJson,
} from "./lib/common.mjs";
import { API, ApiError, TEST_MODE, api, catalog, imageEndpoints, imagePrice, readKey, requireKey, speechParams, speechPrice, videoPrice } from "./lib/openrouter.mjs";
import { planItems } from "./lib/items.mjs";
import { probeMedia } from "./lib/media.mjs";

const round = (value, places = 4) => Math.round(value * 10 ** places) / 10 ** places;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Resolves with the promise's value, or with { timeout: true } after `ms`; never leaves a timer behind. */
function withTimeout(promise, ms) {
  let timer;
  const limit = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ timeout: true }), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}
const MUSIC_BANNED_WORDS = /\b(v[ií]deo|video|ai|ia|intelig[eê]ncia artificial|artificial intelligence|produto|product|marca|brand|logo)\b/i;

// ---------------------------------------------------------------- ledger

function loadLedger(paths) {
  return readJsonIfExists(paths.generations, { items: {} });
}
const saveLedger = (paths, ledger) => writeJson(paths.generations, ledger);

function attemptsOf(ledger, itemId) {
  if (!ledger.items[itemId]) ledger.items[itemId] = { attempts: [] };
  return ledger.items[itemId].attempts;
}

/** USD already committed in this plan version: real costs, plus estimates of jobs still running. */
function spentInVersion(ledger, version) {
  let total = 0;
  for (const entry of Object.values(ledger.items)) {
    for (const attempt of entry.attempts) {
      if (attempt.version !== version) continue;
      if (attempt.status === "completed" || attempt.status === "failed") total += Number(attempt.cost_usd ?? 0);
      if (attempt.status === "pending") total += Number(attempt.estimate_usd ?? 0);
    }
  }
  return round(total);
}

function spentTotal(ledger) {
  let total = 0;
  for (const entry of Object.values(ledger.items)) {
    for (const attempt of entry.attempts) total += Number(attempt.cost_usd ?? 0);
  }
  return round(total);
}

/** The finished attempt the composition uses for this item: the one marked selected, else the latest. */
function currentAttempt(ledger, item, videoDir) {
  const done = (ledger.items[item.id]?.attempts ?? []).filter(
    (attempt) => attempt.status === "completed" && attempt.hash === item.hash && attempt.file && existsSync(join(videoDir, attempt.file)),
  );
  return done.find((attempt) => attempt.selected) ?? done.at(-1) ?? null;
}

// ---------------------------------------------------------------- estimate

function capOf(plan, config) {
  const requested = Number(plan.budget?.cap_usd ?? config.budget.default_cap_usd);
  return Math.min(Number.isFinite(requested) ? requested : config.budget.default_cap_usd, config.budget.max_cap_usd);
}

const inList = (list, value) => !Array.isArray(list) || list.length === 0 || list.some((entry) => String(entry).toLowerCase() === String(value).toLowerCase());

async function priceItem(item, plan, config, data, videoDir) {
  const errors = [];
  const warnings = [];
  let estimate = 0;
  let detail = "";
  if (item.type === "video") {
    const model = data.video.find((entry) => entry.id === item.model);
    if (!model) {
      errors.push(`modelo de video "${item.model}" nao existe no OpenRouter (veja generate.mjs models --type video)`);
      return { estimate, errors, warnings, detail };
    }
    const p = item.params;
    const durations = (model.supported_durations ?? []).filter((value) => value > 0);
    if (durations.length && !durations.includes(p.duration)) errors.push(`duracao ${p.duration} s nao suportada por ${item.model}: use ${durations.join(", ")}`);
    if (!inList(model.supported_resolutions, p.resolution)) errors.push(`resolucao ${p.resolution} nao suportada: use ${model.supported_resolutions.join(", ")}`);
    if (!inList(model.supported_aspect_ratios, p.aspect_ratio)) errors.push(`proporcao ${p.aspect_ratio} nao suportada: use ${model.supported_aspect_ratios.join(", ")}`);
    if (p.generate_audio && model.generate_audio !== true) errors.push(`${item.model} nao gera audio`);
    if ((model.required_input_modalities ?? []).includes("image") && !item.first_frame) {
      errors.push(`${item.model} exige uma imagem de primeiro quadro (generation.first_frame)`);
    }
    if (p.seed !== null && model.seed === false) warnings.push(`${item.model} ignora seed`);
    if (item.first_frame) {
      if (item.first_frame.kind === "unknown") errors.push(`first_frame "${plan.scenes.find((s) => s.id === item.scene)?.generation?.first_frame}" nao e um material do usuario nem uma cena ai_image`);
      else if (!inList(model.supported_frame_images ?? [], "first_frame") || !model.supported_frame_images) errors.push(`${item.model} nao aceita imagem de primeiro quadro`);
      else if (item.first_frame.kind === "asset" && !existsSync(join(videoDir, item.first_frame.path))) errors.push(`imagem ${item.first_frame.path} nao existe`);
    }
    const price = videoPrice(model, { resolution: p.resolution, audio: p.generate_audio, frameImages: item.first_frame ? 1 : 0 });
    if (!price) {
      errors.push(`${item.model} cobra por tokens ou por um SKU desconhecido; escolha outro modelo`);
      return { estimate, errors, warnings, detail };
    }
    estimate = Math.max(price.minimum, price.per_second * (p.duration ?? 0) + price.per_request);
    detail = `${p.duration} s x US$ ${price.per_second}/s (${price.sku})`;
  } else if (item.type === "image") {
    if (!data.images.some((entry) => entry.id === item.model)) {
      errors.push(`modelo de imagem "${item.model}" nao existe no OpenRouter`);
      return { estimate, errors, warnings, detail };
    }
    const endpoints = await imageEndpoints(config, item.model);
    const params = endpoints[0]?.supported_parameters ?? {};
    if (params.aspect_ratio?.values && !inList(params.aspect_ratio.values, item.params.aspect_ratio)) {
      errors.push(`proporcao ${item.params.aspect_ratio} nao suportada por ${item.model}: use ${params.aspect_ratio.values.join(", ")}`);
    }
    if (params.resolution?.values && item.params.resolution && !inList(params.resolution.values, item.params.resolution)) {
      errors.push(`resolucao ${item.params.resolution} nao suportada por ${item.model}: use ${params.resolution.values.join(", ")}`);
    }
    if (item.params.seed !== null && !params.seed) warnings.push(`${item.model} ignora seed`);
    const price = imagePrice(endpoints, item.params.resolution);
    if (price === null) {
      errors.push(`${item.model} cobra por tokens; escolha um modelo com preco por imagem`);
      return { estimate, errors, warnings, detail };
    }
    estimate = price;
    detail = `1 imagem x US$ ${price}`;
  } else if (item.type === "tts" || item.type === "sfx") {
    const model = data.speech.find((entry) => entry.id === item.model);
    if (!model) {
      errors.push(`modelo de audio "${item.model}" nao existe no OpenRouter (veja generate.mjs models --type speech)`);
      return { estimate, errors, warnings, detail };
    }
    const params = speechParams(model);
    const formats = params.response_format?.values ?? [];
    if (formats.length && !formats.includes("mp3") && !formats.includes("wav")) errors.push(`${item.model} so entrega ${formats.join(", ")}`);
    if (item.type === "tts") {
      const voices = params.voice?.values;
      if (!item.params.voice && Array.isArray(voices)) errors.push(`informe a voz (audio.narration.voice): ${voices.slice(0, 12).join(", ")}`);
      else if (item.params.voice && Array.isArray(voices) && !voices.includes(item.params.voice)) {
        errors.push(`voz "${item.params.voice}" nao existe em ${item.model}`);
      }
    }
    const price = speechPrice(data, item.model);
    if (!price) {
      errors.push(`sem preco publicado para ${item.model}`);
      return { estimate, errors, warnings, detail };
    }
    const chars = item.params.input.length;
    const seconds = item.type === "sfx" ? Number(item.params.duration_s ?? 5) * 1.5 : chars / 14;
    estimate = chars * price.per_char + seconds * price.per_second;
    detail = item.type === "sfx" ? `~${round(seconds, 1)} s de audio` : `${chars} caracteres`;
  } else if (item.type === "music") {
    const price = config.models.music_prices_usd?.[item.model];
    if (price === undefined) errors.push(`sem preco conhecido para ${item.model}: use ${Object.keys(config.models.music_prices_usd).join(" ou ")}`);
    else estimate = price;
    if (MUSIC_BANNED_WORDS.test(item.params.prompt)) {
      warnings.push("o prompt de musica cita video, IA, produto ou marca; o Lyria recusa esses pedidos. Descreva so a musica");
    }
    const fixed = config.models.music_fixed_seconds?.[item.model];
    if (fixed && Number(item.params.duration_s) > fixed) warnings.push(`${item.model} gera sempre ${fixed} s; o video tem ${item.params.duration_s} s`);
    detail = "1 musica";
  }
  return { estimate: round(estimate), errors, warnings, detail };
}

async function estimate(id, { quiet = false } = {}) {
  const config = loadConfig();
  const plan = loadPlan(id);
  const paths = videoPaths(id);
  const ledger = loadLedger(paths);
  const items = planItems(plan, config, paths.dir);
  const data = items.length ? await catalog(config) : null;
  const rows = [];
  const errors = [];
  const warnings = [];
  for (const item of items) {
    const priced = await priceItem(item, plan, config, data, paths.dir);
    const reused = Boolean(currentAttempt(ledger, item, paths.dir));
    rows.push({ id: item.id, type: item.type, model: item.model, estimate_usd: priced.estimate, to_spend_usd: reused ? 0 : priced.estimate, reused, detail: priced.detail });
    for (const message of priced.errors) errors.push({ item: item.id, message });
    for (const message of priced.warnings) warnings.push({ item: item.id, message });
  }
  const cap = capOf(plan, config);
  const margin = config.budget.estimate_margin;
  const toSpend = round(rows.reduce((sum, row) => sum + row.to_spend_usd, 0));
  const spent = spentInVersion(ledger, plan.version);
  const reserve = round(toSpend * margin);
  const fits = round(spent + reserve) <= cap + 1e-9;
  const result = {
    plan_hash: hashPlan(plan),
    version: plan.version,
    at: now(),
    items: rows,
    total_usd: round(rows.reduce((sum, row) => sum + row.estimate_usd, 0)),
    to_spend_usd: toSpend,
    already_spent_usd: spent,
    reserve_usd: reserve,
    cap_usd: cap,
    margin,
    fits,
    errors,
    warnings,
  };
  writeJson(paths.estimate, result);
  if (!quiet) {
    printJson({
      ok: errors.length === 0 && fits,
      ...result,
      next:
        errors.length > 0
          ? "corrija os itens com erro no plano e rode estimate de novo"
          : fits
            ? "custo dentro do teto"
            : `nao cabe no teto de US$ ${cap}: troque para modelos mais baratos, resolucao menor ou clipes mais curtos, ou troque cenas por ai_image ou code`,
    });
    if (errors.length > 0 || !fits) process.exitCode = 1;
  }
  return result;
}

// ---------------------------------------------------------------- media helpers

function ffmpeg(args) {
  const result = spawnSync("ffmpeg", ["-v", "error", "-y", ...args], { encoding: "utf8", windowsHide: true });
  if (result.status !== 0) throw new Error(`ffmpeg falhou: ${result.stderr?.slice(-400)}`);
}

function sniff(buffer) {
  const head = buffer.subarray(0, 12);
  if (head.subarray(0, 4).toString("latin1") === "RIFF") return head.subarray(8, 12).toString("latin1") === "WEBP" ? "webp" : "wav";
  if (head.subarray(0, 3).toString("latin1") === "ID3" || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) return "mp3";
  if (head.subarray(0, 4).toString("latin1") === "OggS") return "ogg";
  if (head.subarray(0, 4).toString("latin1") === "fLaC") return "flac";
  if (head[0] === 0x89 && head.subarray(1, 4).toString("latin1") === "PNG") return "png";
  if (head[0] === 0xff && head[1] === 0xd8) return "jpg";
  if (head.subarray(4, 8).toString("latin1") === "ftyp") return "mp4";
  if (head.subarray(0, 4).toString("hex") === "1a45dfa3") return "webm";
  return "unknown";
}

/** Writes the generated bytes to `target` in the format the composition expects (mp4, png or mp3). */
function storeMedia(buffer, target, kind, { pcmRate = 24000, pcmChannels = 1 } = {}) {
  mkdirSync(dirname(target), { recursive: true });
  const format = sniff(buffer);
  const wanted = extname(target).slice(1);
  if (format === wanted || (wanted === "mp4" && format === "mp4")) {
    writeFileSync(target, buffer);
    return format;
  }
  const raw = `${target}.src.${format === "unknown" ? (kind === "image" ? "bin" : "pcm") : format}`;
  writeFileSync(raw, buffer);
  try {
    if (kind === "image") ffmpeg(["-i", raw, target]);
    else if (kind === "video") ffmpeg(["-i", raw, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-c:a", "aac", target]);
    else if (format === "unknown") ffmpeg(["-f", "s16le", "-ar", String(pcmRate), "-ac", String(pcmChannels), "-i", raw, "-c:a", "libmp3lame", "-q:a", "2", target]);
    else ffmpeg(["-i", raw, "-c:a", "libmp3lame", "-q:a", "2", target]);
  } finally {
    rmSync(raw, { force: true });
  }
  return format;
}

function checkMedia(file, item) {
  const info = probeMedia(file);
  if (!info) return "o arquivo gerado nao abre no ffprobe";
  if (item.type === "video") {
    if (!info.width || !info.height) return "o arquivo nao tem video";
    if (info.duration_s !== null && info.duration_s + 0.6 < Number(item.params.duration)) return `o clipe tem ${info.duration_s} s, pedido ${item.params.duration} s`;
  }
  if (item.type === "image" && (!info.width || !info.height)) return "a imagem nao abre";
  if (["tts", "sfx", "music"].includes(item.type) && !info.has_audio) return "o arquivo nao tem audio";
  return null;
}

function dataUrl(file) {
  const ext = extname(file).toLowerCase();
  const mime = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" }[ext] ?? "image/png";
  return `data:${mime};base64,${readFileSync(file).toString("base64")}`;
}

async function costFromGeneration(key, generationId, fallback) {
  if (!generationId) return { cost: fallback, source: "estimativa" };
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const result = await api("GET", `/generation?id=${encodeURIComponent(generationId)}`, { key, retry: false, timeoutMs: 20_000 });
      const cost = result?.data?.total_cost ?? result?.total_cost;
      if (typeof cost === "number") return { cost, source: "generation" };
    } catch {
      // stats can lag a few seconds behind the response
    }
    await sleep(2000);
  }
  return { cost: fallback, source: "estimativa" };
}

// ---------------------------------------------------------------- one generation per type

async function generateImage(item, ctx) {
  const body = { model: item.model, prompt: item.params.prompt, n: 1 };
  if (item.params.aspect_ratio) body.aspect_ratio = item.params.aspect_ratio;
  if (item.params.resolution) body.resolution = item.params.resolution;
  if (ctx.seed !== null && ctx.seed !== undefined) body.seed = ctx.seed;
  if (ctx.dryRun) return { dry: body };
  const result = await api("POST", "/images", { key: ctx.key, body, timeoutMs: 300_000, retry: true });
  const first = result?.data?.[0];
  let buffer;
  if (first?.b64_json) buffer = Buffer.from(first.b64_json, "base64");
  else if (first?.url && /^https:\/\//.test(first.url)) buffer = Buffer.from(await (await fetch(first.url)).arrayBuffer());
  else throw new Error("a resposta nao trouxe imagem");
  return { buffer, cost: result?.usage?.cost ?? null, generation_id: result?.id ?? null };
}

async function generateSpeech(item, ctx) {
  const model = ctx.data.speech.find((entry) => entry.id === item.model);
  const formats = speechParams(model).response_format?.values ?? ["mp3"];
  const format = formats.includes("mp3") ? "mp3" : "wav";
  const body = { model: item.model, input: item.type === "sfx" ? sfxPrompt(item) : item.params.input, response_format: format };
  if (item.type === "tts") {
    if (item.params.voice) body.voice = item.params.voice;
    if (item.params.speed !== null && item.params.speed !== undefined) body.speed = item.params.speed;
    if (item.params.instructions) body.instructions = item.params.instructions;
  }
  if (ctx.dryRun) return { dry: body };
  const { buffer, headers } = await api("POST", "/audio/speech", { key: ctx.key, body, timeoutMs: 300_000, retry: true, as: "buffer" });
  if ((headers.get("content-type") ?? "").includes("application/json")) {
    const json = JSON.parse(buffer.toString("utf8"));
    if (json.url) throw new Error("a resposta veio como link em vez de audio");
    throw new Error(`resposta inesperada: ${buffer.toString("utf8").slice(0, 200)}`);
  }
  return { buffer, cost: null, generation_id: headers.get("x-generation-id") };
}

function sfxPrompt(item) {
  const seconds = Number(item.params.duration_s);
  let text = item.params.input.trim().replace(/[.\s]+$/, "");
  if (Number.isFinite(seconds) && !/second|segundo/i.test(text)) text += `. Duration: about ${seconds} seconds`;
  if (!/no music/i.test(text)) text += ". No music, no voices";
  return `${text}.`;
}

async function generateMusic(item, ctx) {
  const fixed = ctx.config.models.music_fixed_seconds?.[item.model];
  let prompt = item.params.prompt;
  if (!fixed && item.params.duration_s && !/second|segundo/i.test(prompt)) prompt += ` Length: about ${Math.ceil(item.params.duration_s)} seconds.`;
  const body = {
    model: item.model,
    messages: [{ role: "user", content: prompt }],
    modalities: ["text", "audio"],
    stream: true,
    usage: { include: true },
  };
  if (ctx.dryRun) return { dry: body };
  const response = await api("POST", "/chat/completions", { key: ctx.key, body, timeoutMs: 600_000, retry: false, as: "response" });
  const decoder = new TextDecoder();
  const reader = response.body.getReader();
  const chunks = [];
  let pending = "";
  let cost = null;
  let generationId = null;
  let streamError = null;
  const streamDeadline = Date.now() + 600_000;
  for (;;) {
    const left = streamDeadline - Date.now();
    const read = left > 0 ? await withTimeout(reader.read(), left) : { timeout: true };
    if (read.timeout) {
      await reader.cancel().catch(() => {});
      throw new Error("tempo esgotado recebendo a musica");
    }
    const { done, value } = read;
    if (done) break;
    if (!value) continue;
    pending += decoder.decode(value, { stream: true });
    const lines = pending.split("\n");
    pending = lines.pop();
    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      let chunk;
      try {
        chunk = JSON.parse(payload);
      } catch {
        continue;
      }
      generationId = chunk.id ?? generationId;
      if (chunk.error) streamError = chunk.error.message ?? JSON.stringify(chunk.error);
      if (typeof chunk.usage?.cost === "number") cost = chunk.usage.cost;
      for (const choice of chunk.choices ?? []) {
        const audio = choice.delta?.audio ?? choice.message?.audio;
        if (typeof audio === "string") chunks.push(audio);
        else if (audio?.data) chunks.push(audio.data);
        for (const part of Array.isArray(choice.delta?.content) ? choice.delta.content : []) {
          if (part?.type === "audio" && (part.data || part.audio?.data)) chunks.push(part.data ?? part.audio.data);
        }
      }
    }
  }
  if (chunks.length === 0) {
    throw new Error(`nenhum audio na resposta${streamError ? `: ${streamError}` : ""}. Se for PROHIBITED_CONTENT, o prompt precisa descrever so a musica`);
  }
  const buffer = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk, "base64")));
  return { buffer, cost, generation_id: generationId, pcm: { rate: 48000, channels: 2 } };
}

/** Submits one video job and returns the job record (persisted by the caller before polling). */
async function submitVideo(item, ctx) {
  const model = ctx.data.video.find((entry) => entry.id === item.model);
  const p = item.params;
  const body = { model: item.model, prompt: p.prompt, duration: p.duration, resolution: p.resolution, aspect_ratio: p.aspect_ratio };
  if (model?.generate_audio === true) body.generate_audio = p.generate_audio;
  if (ctx.seed !== null && ctx.seed !== undefined && model?.seed !== false) body.seed = ctx.seed;
  if (item.first_frame?.path) {
    const file = join(ctx.paths.dir, item.first_frame.path);
    body.frame_images = [{ type: "image_url", image_url: { url: ctx.dryRun && !existsSync(file) ? "<imagem>" : ctx.dryRun ? "<base64>" : dataUrl(file) }, frame_type: "first_frame" }];
  }
  if (ctx.dryRun) return { dry: body };
  const result = await api("POST", "/videos", { key: ctx.key, body, timeoutMs: 120_000, retry: false });
  if (!result?.id || !result?.polling_url) throw new Error(`resposta sem job: ${JSON.stringify(result).slice(0, 200)}`);
  return { job_id: result.id, polling_url: result.polling_url };
}

async function pollVideo(attempt, ctx, deadline) {
  const url = attempt.polling_url ?? `${API}/videos/${attempt.job_id}`;
  if (!url.startsWith(`${API}/videos/`)) throw new Error(`polling_url inesperada: ${url}`);
  const interval = ctx.config.openrouter.poll_interval_s * 1000;
  for (;;) {
    let status;
    try {
      status = await api("GET", url, { key: ctx.key, timeoutMs: 60_000 });
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await sleep(interval);
      continue;
    }
    if (status.status === "completed") return status;
    if (["failed", "cancelled", "expired"].includes(status.status)) {
      const reason = typeof status.error === "string" ? status.error : JSON.stringify(status.error ?? "sem detalhe");
      const error = new Error(`job ${status.status}: ${reason}`);
      error.cost = status.usage?.cost ?? 0;
      throw error;
    }
    if (Date.now() > deadline) {
      const error = new Error("tempo esgotado esperando o video; o job continua no OpenRouter e run retoma sem pagar de novo");
      error.timeout = true;
      throw error;
    }
    await sleep(interval);
  }
}

async function downloadVideo(status, ctx) {
  const url = status.unsigned_urls?.[0];
  if (!url || !url.startsWith(`${API}/videos/`)) throw new Error("o job terminou sem link de download");
  const { buffer } = await api("GET", url, { key: ctx.key, timeoutMs: 300_000, as: "buffer" });
  return buffer;
}

// ---------------------------------------------------------------- run

function publish(ctx, item, attemptFile) {
  const canonical = join(ctx.paths.dir, item.file);
  if (join(ctx.paths.dir, attemptFile) !== canonical) copyFileSync(join(ctx.paths.dir, attemptFile), canonical);
  if (existsSync(ctx.paths.composition)) {
    const target = join(ctx.paths.composition, item.file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(canonical, target);
  }
}

/** Preview stills of a generated clip (start, middle, end) so the producer can judge it without playing it. */
function previewFrames(ctx, item, attemptFile) {
  const source = join(ctx.paths.dir, attemptFile);
  if (item.type === "image") return [rel(source)];
  if (item.type !== "video") return [];
  const info = probeMedia(source);
  const duration = info?.duration_s ?? Number(item.params.duration ?? 4);
  const dir = join(ctx.paths.dir, "assets", "gen", "frames");
  mkdirSync(dir, { recursive: true });
  const stem = attemptFile.split("/").pop().replace(/\.[^.]+$/, "");
  const frames = [];
  for (const [label, at] of [
    ["start", Math.min(0.3, duration / 4)],
    ["mid", duration / 2],
    ["end", Math.max(duration - 0.3, 0)],
  ]) {
    const out = join(dir, `${stem}-${label}.jpg`);
    const result = spawnSync("ffmpeg", ["-v", "error", "-y", "-ss", String(at), "-i", source, "-frames:v", "1", "-vf", "scale=960:-2", "-q:v", "3", out], {
      windowsHide: true,
    });
    if (result.status === 0 && existsSync(out)) frames.push(rel(out));
  }
  return frames;
}

function attemptFileName(item, n) {
  const ext = extname(item.file);
  return `assets/gen/attempts/${item.id}.a${n}${ext}`;
}

function seedFor(item, n) {
  const base = item.params.seed;
  if (base === null || base === undefined) return n === 1 ? null : 1000 + n * 7919;
  return n === 1 ? base : base + (n - 1) * 1000;
}

function budgetGate(ctx, estimateUsd) {
  const spent = spentInVersion(ctx.ledger, ctx.plan.version);
  const reserve = round(estimateUsd * ctx.config.budget.estimate_margin);
  if (round(spent + reserve) > ctx.cap + 1e-9) {
    return `teto de US$ ${ctx.cap} atingido: ja comprometido US$ ${spent}, este item precisa de US$ ${reserve}`;
  }
  return null;
}

async function runItem(item, ctx, { attemptNumber, reason = null }) {
  const row = ctx.estimate.items.find((entry) => entry.id === item.id);
  const estimateUsd = row?.estimate_usd ?? 0;
  const attempts = attemptsOf(ctx.ledger, item.id);
  const max = ctx.config.openrouter.max_attempts_per_item;
  if (attempts.filter((attempt) => attempt.version === ctx.plan.version).length >= max) {
    return { id: item.id, ok: false, error: `limite de ${max} tentativas para ${item.id} nesta versao` };
  }
  const blocked = budgetGate(ctx, estimateUsd);
  if (blocked) return { id: item.id, ok: false, error: blocked };
  const seed = seedFor(item, attemptNumber);
  const file = attemptFileName(item, attemptNumber);
  const attempt = {
    n: attemptNumber,
    version: ctx.plan.version,
    hash: item.hash,
    model: item.model,
    seed,
    reason,
    started_at: now(),
    status: "pending",
    estimate_usd: estimateUsd,
    cost_usd: null,
    file: null,
    error: null,
  };
  const work = { image: generateImage, tts: generateSpeech, sfx: generateSpeech, music: generateMusic }[item.type];
  if (ctx.dryRun) {
    const dry = item.type === "video" ? await submitVideo(item, { ...ctx, seed }) : await work(item, { ...ctx, seed });
    return { id: item.id, ok: true, dry_run: true, estimate_usd: estimateUsd, request: dry.dry };
  }
  attempts.push(attempt);
  saveLedger(ctx.paths, ctx.ledger);
  try {
    if (item.type === "video") {
      const job = await submitVideo(item, { ...ctx, seed });
      Object.assign(attempt, job);
      saveLedger(ctx.paths, ctx.ledger);
      return await finishVideo(item, attempt, ctx, file);
    }
    const result = await work(item, { ...ctx, seed });
    const format = storeMedia(result.buffer, join(ctx.paths.dir, file), item.type === "image" ? "image" : "audio", {
      pcmRate: result.pcm?.rate ?? 24000,
      pcmChannels: result.pcm?.channels ?? 1,
    });
    const problem = checkMedia(join(ctx.paths.dir, file), item);
    const cost = typeof result.cost === "number" ? { cost: result.cost, source: "resposta" } : await costFromGeneration(ctx.key, result.generation_id, estimateUsd);
    Object.assign(attempt, { status: problem ? "failed" : "completed", cost_usd: round(cost.cost), cost_source: cost.source, file, format, error: problem, finished_at: now() });
    saveLedger(ctx.paths, ctx.ledger);
    if (problem) return { id: item.id, ok: false, error: problem, cost_usd: attempt.cost_usd };
    publish(ctx, item, file);
    return { id: item.id, ok: true, file: item.file, cost_usd: attempt.cost_usd, attempt: attemptNumber, frames: previewFrames(ctx, item, file) };
  } catch (error) {
    const billed = error instanceof ApiError ? 0 : Number(error.cost ?? 0);
    Object.assign(attempt, { status: "failed", cost_usd: round(billed), error: error.message, finished_at: now() });
    saveLedger(ctx.paths, ctx.ledger);
    return { id: item.id, ok: false, error: error.message, cost_usd: attempt.cost_usd };
  }
}

async function finishVideo(item, attempt, ctx, file) {
  try {
    const status = await pollVideo(attempt, ctx, ctx.deadline);
    const buffer = await downloadVideo(status, ctx);
    storeMedia(buffer, join(ctx.paths.dir, file), "video");
    const problem = checkMedia(join(ctx.paths.dir, file), item);
    const cost = typeof status.usage?.cost === "number" ? { cost: status.usage.cost, source: "resposta" } : await costFromGeneration(ctx.key, status.generation_id, attempt.estimate_usd);
    Object.assign(attempt, {
      status: problem ? "failed" : "completed",
      cost_usd: round(cost.cost),
      cost_source: cost.source,
      generation_id: status.generation_id ?? null,
      file,
      error: problem,
      finished_at: now(),
    });
    saveLedger(ctx.paths, ctx.ledger);
    if (problem) return { id: item.id, ok: false, error: problem, cost_usd: attempt.cost_usd };
    publish(ctx, item, file);
    return { id: item.id, ok: true, file: item.file, cost_usd: attempt.cost_usd, attempt: attempt.n, frames: previewFrames(ctx, item, file) };
  } catch (error) {
    if (error.timeout) {
      saveLedger(ctx.paths, ctx.ledger);
      return { id: item.id, ok: false, pending: true, error: error.message };
    }
    Object.assign(attempt, { status: "failed", cost_usd: round(Number(error.cost ?? 0)), error: error.message, finished_at: now() });
    saveLedger(ctx.paths, ctx.ledger);
    return { id: item.id, ok: false, error: error.message, cost_usd: attempt.cost_usd };
  }
}

// ---------------------------------------------------------------- lock

/** One paying process per video at a time, so two runs can never submit the same item twice. */
function takeLock(paths) {
  const file = join(paths.dir, ".generate.lock");
  if (existsSync(file)) {
    let holder = null;
    try {
      holder = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      holder = null;
    }
    let alive = false;
    if (holder?.pid) {
      try {
        process.kill(holder.pid, 0);
        alive = true;
      } catch (error) {
        alive = error.code === "EPERM";
      }
    }
    if (alive) {
      throw new UserError(`outra geracao deste video esta rodando (pid ${holder.pid}, desde ${holder.at}). Espere ela terminar; nao rode de novo`);
    }
  }
  writeFileSync(file, JSON.stringify({ pid: process.pid, at: now() }), "utf8");
  const release = () => {
    try {
      const current = JSON.parse(readFileSync(file, "utf8"));
      if (current.pid === process.pid) rmSync(file, { force: true });
    } catch {
      // already gone
    }
  };
  process.on("exit", release);
  for (const signal of ["SIGINT", "SIGTERM", "SIGBREAK"]) {
    process.on(signal, () => {
      release();
      process.exit(130);
    });
  }
}

async function context(id, { dryRun = false } = {}) {
  const config = loadConfig();
  const plan = loadPlan(id);
  const state = loadState(id);
  const paths = videoPaths(id);
  if (!dryRun) {
    if (state.status !== "PRODUCING") throw new UserError(`geracao so roda durante a producao (situacao atual: ${state.status}). O produtor abre com plan.mjs start`);
    if (!approvalIsValid(state, plan)) throw new UserError("o plano mudou depois da aprovacao: pare com BLOCKED");
    takeLock(paths);
  }
  const runTimeout = TEST_MODE && Number(process.env.VIDEO_WORKFLOW_TEST_TIMEOUT_S) > 0 ? Number(process.env.VIDEO_WORKFLOW_TEST_TIMEOUT_S) * 1000 : config.openrouter.run_timeout_min * 60_000;
  if (TEST_MODE) config.openrouter.poll_interval_s = 0.2;
  let current = readJsonIfExists(paths.estimate);
  if (!current || current.plan_hash !== hashPlan(plan)) current = await estimate(id, { quiet: true });
  if (current.errors.length > 0) throw new UserError(`o plano tem itens invalidos: ${current.errors.map((e) => `${e.item}: ${e.message}`).join("; ")}`);
  const key = dryRun ? readKey(config) : requireKey(config);
  const data = await catalog(config);
  mkdirSync(join(paths.dir, "assets", "gen", "attempts"), { recursive: true });
  return {
    config,
    plan,
    paths,
    key,
    data,
    dryRun,
    estimate: current,
    ledger: loadLedger(paths),
    cap: capOf(plan, config),
    items: planItems(plan, config, paths.dir),
    deadline: Date.now() + runTimeout,
  };
}

async function run(id, flags) {
  const ctx = await context(id, { dryRun: flags["dry-run"] === true });
  const only = typeof flags.only === "string" ? new Set(flags.only.split(",").map((value) => value.trim())) : null;
  const wanted = ctx.items.filter((item) => !only || only.has(item.id));
  const results = [];
  const todo = [];
  for (const item of wanted) {
    const done = currentAttempt(ctx.ledger, item, ctx.paths.dir);
    if (done && !ctx.dryRun) {
      publish(ctx, item, done.file);
      results.push({ id: item.id, ok: true, file: item.file, reused: true, cost_usd: 0, frames: previewFrames(ctx, item, done.file) });
      continue;
    }
    todo.push(item);
  }

  // Images first (video first frames may depend on them), then video jobs alongside the audio items.
  for (const item of todo.filter((entry) => entry.type === "image")) {
    const n = attemptsOf(ctx.ledger, item.id).length + 1;
    results.push(await runItem(item, ctx, { attemptNumber: n }));
  }
  const videos = todo.filter((entry) => entry.type === "video");
  const audio = todo.filter((entry) => ["tts", "sfx", "music"].includes(entry.type));
  const videoTasks = videos.map(async (item) => {
    const attempts = attemptsOf(ctx.ledger, item.id);
    const running = attempts.find((attempt) => attempt.status === "pending" && attempt.hash === item.hash && attempt.job_id);
    if (running && !ctx.dryRun) return finishVideo(item, running, ctx, attemptFileName(item, running.n));
    if (item.first_frame?.kind === "item" && !ctx.dryRun) {
      const source = ctx.items.find((entry) => entry.id === item.first_frame.item);
      if (!source || !currentAttempt(ctx.ledger, source, ctx.paths.dir)) {
        return { id: item.id, ok: false, error: `a imagem de primeiro quadro (${item.first_frame.item}) nao foi gerada` };
      }
    }
    return runItem(item, ctx, { attemptNumber: attempts.length + 1 });
  });
  const audioTask = (async () => {
    const list = [];
    for (const item of audio) list.push(await runItem(item, ctx, { attemptNumber: attemptsOf(ctx.ledger, item.id).length + 1 }));
    return list;
  })();
  const [videoResults, audioResults] = await Promise.all([Promise.all(videoTasks), audioTask]);
  results.push(...videoResults, ...audioResults);
  report(ctx, results);
}

async function retry(id, itemId, flags) {
  if (typeof flags.reason !== "string" || !flags.reason.trim()) throw new UserError('--reason "o que saiu errado" e obrigatorio');
  const ctx = await context(id);
  const item = ctx.items.find((entry) => entry.id === itemId);
  if (!item) throw new UserError(`item "${itemId}" nao existe. Itens: ${ctx.items.map((entry) => entry.id).join(", ")}`);
  const attempts = attemptsOf(ctx.ledger, item.id);
  if (attempts.some((attempt) => attempt.status === "pending")) throw new UserError("ha um job deste item em andamento: rode run para terminar");
  const result = await runItem(item, ctx, { attemptNumber: attempts.length + 1, reason: flags.reason });
  if (result.ok) {
    for (const attempt of attempts) attempt.selected = false;
    attempts.at(-1).selected = true;
    saveLedger(ctx.paths, ctx.ledger);
  }
  report(ctx, [result]);
}

async function select(id, itemId, flags) {
  const config = loadConfig();
  const plan = loadPlan(id);
  const paths = videoPaths(id);
  const ledger = loadLedger(paths);
  const item = planItems(plan, config, paths.dir).find((entry) => entry.id === itemId);
  if (!item) throw new UserError(`item "${itemId}" nao existe neste plano`);
  const n = Number(flags.attempt);
  const attempts = attemptsOf(ledger, itemId);
  const chosen = attempts.find((attempt) => attempt.n === n && attempt.status === "completed" && attempt.hash === item.hash);
  if (!chosen) throw new UserError(`tentativa ${flags.attempt} de ${itemId} nao existe ou nao terminou`);
  for (const attempt of attempts) attempt.selected = attempt === chosen;
  saveLedger(paths, ledger);
  publish({ paths }, item, chosen.file);
  printJson({ ok: true, item: itemId, attempt: n, file: item.file, cost_usd: 0 });
}

function report(ctx, results) {
  const failures = results.filter((result) => !result.ok);
  const spent = spentInVersion(ctx.ledger, ctx.plan.version);
  printJson({
    ok: failures.length === 0,
    dry_run: ctx.dryRun || undefined,
    results,
    spent_version_usd: ctx.dryRun ? undefined : spent,
    cap_usd: ctx.cap,
    remaining_usd: ctx.dryRun ? undefined : round(ctx.cap - spent),
    next:
      failures.length === 0
        ? "midia pronta em assets/gen (copiada para composition/assets/gen)"
        : failures.some((failure) => failure.pending)
          ? "algum video ainda esta sendo gerado: rode run de novo para continuar sem pagar outra vez"
          : "veja o erro de cada item; retry gera de novo com outra seed, se houver tentativa e verba",
  });
  if (failures.length > 0) process.exitCode = 1;
}

// ---------------------------------------------------------------- key, models, status

async function keyInfo() {
  const config = loadConfig();
  const key = readKey(config);
  if (!key) {
    printJson({ ok: false, key: false, variable: config.openrouter.key_env, next: "sem chave: a geracao paga fica indisponivel ate o usuario salvar a chave (README.md)" });
    process.exitCode = 1;
    return;
  }
  try {
    const info = await api("GET", "/key", { key, timeoutMs: 20_000 });
    const d = info?.data ?? {};
    const budgets = Array.isArray(d.budgets) ? d.budgets : [];
    const tightest = budgets.reduce((low, budget) => (low === null || budget.remaining_usd < low ? budget.remaining_usd : low), null);
    const remaining = [d.limit_remaining, tightest].filter((value) => typeof value === "number");
    printJson({
      ok: true,
      key: true,
      limit_usd: d.limit ?? null,
      usage_usd: d.usage ?? null,
      remaining_usd: remaining.length ? Math.min(...remaining) : null,
      is_free_tier: d.is_free_tier ?? null,
    });
  } catch (error) {
    printJson({ ok: false, key: true, error: error.message });
    process.exitCode = 1;
  }
}

const compactRange = (values) => {
  const list = (values ?? []).filter((value) => value > 0);
  if (list.length > 4 && list.every((value, index) => index === 0 || value === list[index - 1] + 1)) return `${list[0]}-${list.at(-1)}`;
  return list.join(",");
};

async function models(flags) {
  const config = loadConfig();
  const data = await catalog(config, { refresh: flags.refresh === true });
  const type = flags.type ?? "video";
  const max = flags.max !== undefined ? Number(flags.max) : null;
  if (type === "video") {
    const rows = [];
    for (const model of data.video) {
      const prices = {};
      for (const res of model.supported_resolutions ?? []) {
        const silent = videoPrice(model, { resolution: res, audio: false });
        if (silent) prices[res] = silent.per_second;
      }
      const values = Object.values(prices);
      if (values.length === 0 || !model.supported_durations) continue;
      if (max !== null && Math.min(...values) > max) continue;
      rows.push({
        id: model.id,
        usd_per_s: prices,
        durations: compactRange(model.supported_durations),
        aspect_ratios: model.supported_aspect_ratios,
        first_frame: (model.supported_frame_images ?? []).includes("first_frame"),
        needs_image: (model.required_input_modalities ?? []).includes("image") || undefined,
        audio: model.generate_audio === true,
        seed: model.seed !== false,
        recommended: model.id === config.models.video || config.models.video_alternatives.includes(model.id),
      });
    }
    rows.sort((a, b) => Math.min(...Object.values(a.usd_per_s)) - Math.min(...Object.values(b.usd_per_s)));
    return printJson({ type, note: "preco sem audio, por segundo gerado; com audio custa mais", models: rows });
  }
  if (type === "speech") {
    const lang = typeof flags.lang === "string" ? flags.lang.toLowerCase() : null;
    const rows = data.speech.map((model) => {
      const params = speechParams(model);
      const price = speechPrice(data, model.id);
      const voices = Array.isArray(params.voice?.values) ? params.voice.values : [];
      const filtered = lang ? voices.filter((voice) => voice.toLowerCase().includes(lang)) : voices.slice(0, 8);
      return { id: model.id, usd_per_1000_chars: price ? round(price.per_char * 1000, 5) : null, usd_per_s: price?.per_second || undefined, formats: params.response_format?.values, voices: filtered };
    });
    return printJson({ type, models: rows.filter((row) => !lang || row.voices.length > 0 || row.usd_per_s) });
  }
  if (type === "image") {
    const ids = flags.all === true ? data.images.map((model) => model.id) : [config.models.image, ...config.models.image_alternatives];
    const rows = [];
    for (const id of ids) {
      try {
        const endpoints = await imageEndpoints(config, id);
        const params = endpoints[0]?.supported_parameters ?? {};
        rows.push({ id, usd_per_image: imagePrice(endpoints, params.resolution?.values?.[0]), resolutions: params.resolution?.values, aspect_ratios: params.aspect_ratio?.values, seed: Boolean(params.seed) });
      } catch (error) {
        rows.push({ id, error: error.message });
      }
    }
    return printJson({ type, models: rows });
  }
  if (type === "music") {
    return printJson({
      type,
      models: Object.entries(config.models.music_prices_usd).map(([id, price]) => ({ id, usd_per_song: price, fixed_seconds: config.models.music_fixed_seconds?.[id] ?? null })),
      note: "descreva so a musica (genero, instrumentos, BPM, clima, estrutura com tempos); citar video, IA, produto ou marca faz o pedido ser recusado",
    });
  }
  throw new UserError("--type video, image, speech ou music");
}

function status(id) {
  const config = loadConfig();
  const plan = loadPlan(id);
  const paths = videoPaths(id);
  const ledger = loadLedger(paths);
  const items = planItems(plan, config, paths.dir);
  const est = readJsonIfExists(paths.estimate);
  printJson({
    id,
    version: plan.version,
    cap_usd: capOf(plan, config),
    estimate_current: est?.plan_hash === hashPlan(plan),
    estimate_to_spend_usd: est?.to_spend_usd ?? null,
    spent_version_usd: spentInVersion(ledger, plan.version),
    spent_total_usd: spentTotal(ledger),
    items: items.map((item) => {
      const attempts = ledger.items[item.id]?.attempts ?? [];
      const current = currentAttempt(ledger, item, paths.dir);
      return {
        id: item.id,
        type: item.type,
        model: item.model,
        ready: Boolean(current),
        file: current ? item.file : null,
        attempts: attempts.map((attempt) => ({ n: attempt.n, version: attempt.version, status: attempt.status, cost_usd: attempt.cost_usd, error: attempt.error ?? undefined, selected: attempt.selected || undefined })),
      };
    }),
  });
}

main(async () => {
  const [command, ...rest] = process.argv.slice(2);
  const { positional, flags } = parseArgs(rest, ["dry-run", "refresh", "all"]);
  if (command === "key") return keyInfo();
  if (command === "models") return models(flags);
  const id = positional[0];
  if (!["estimate", "run", "retry", "select", "status"].includes(command ?? "") || !id) {
    console.log(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 11).map((line) => line.replace(/^\/\/ ?/, "")).join("\n"));
    if (command && command !== "help" && command !== "--help") process.exitCode = 1;
    return;
  }
  if (command === "estimate") return estimate(id);
  if (command === "run") return run(id, flags);
  if (command === "retry") return retry(id, positional[1], flags);
  if (command === "select") return select(id, positional[1], flags);
  if (command === "status") return status(id);
});
