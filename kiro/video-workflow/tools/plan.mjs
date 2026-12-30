#!/usr/bin/env node
// Plan lifecycle for videos/<id>/: create, gather assets, validate, review, approve, produce, deliver, revise.
// Only this tool, tools/hf.mjs and tools/generate.mjs write state files; the agents never edit them by hand.
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import {
  UserError,
  addEvent,
  approvalIsValid,
  hashPlan,
  loadConfig,
  loadPlan,
  loadState,
  main,
  now,
  parseArgs,
  printJson,
  readJson,
  readJsonIfExists,
  rel,
  saveState,
  videoPaths,
  VIDEOS_DIR,
  writeJson,
  writeText,
} from "./lib/common.mjs";
import { validatePlan } from "./lib/validate.mjs";
import { hyperframesSpec, planSummary } from "./lib/documents.mjs";
import { probeMedia } from "./lib/media.mjs";
import { planItems } from "./lib/items.mjs";

const KIND_BY_EXT = {
  ".png": "image",
  ".jpg": "image",
  ".jpeg": "image",
  ".webp": "image",
  ".gif": "image",
  ".avif": "image",
  ".svg": "image",
  ".mp4": "video",
  ".mov": "video",
  ".webm": "video",
  ".mkv": "video",
  ".m4v": "video",
  ".mp3": "audio",
  ".wav": "audio",
  ".m4a": "audio",
  ".aac": "audio",
  ".ogg": "audio",
  ".flac": "audio",
  ".woff2": "font",
  ".woff": "font",
  ".ttf": "font",
  ".otf": "font",
};
const EXT_BY_TYPE = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "image/avif": ".avif",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "audio/mpeg": ".mp3",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/ogg": ".ogg",
  "audio/flac": ".flac",
  "audio/mp4": ".m4a",
  "font/woff2": ".woff2",
  "font/woff": ".woff",
  "font/ttf": ".ttf",
  "font/otf": ".otf",
  "application/font-woff2": ".woff2",
  "application/x-font-ttf": ".ttf",
};
const MAX_DOWNLOAD_BYTES = 100 * 1024 * 1024;

/** Lowercase ASCII file name without accents or spaces, so every tool down the line accepts it. */
function safeFileName(name) {
  const ext = extname(name).toLowerCase().replace(/[^a-z0-9.]/g, "");
  const stem =
    basename(name, extname(name))
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "arquivo";
  return `${stem.slice(0, 60)}${ext}`;
}

const USAGE = `uso: node tools/plan.mjs <comando> <id> [opcoes]
  new <id> --title "..."                      cria videos/<id>/ (reaproveita uma pasta em rascunho vazia)
  asset <id> --from "<arquivo>" | --url "<https://...>" [--name x.png] [--replace]
                                              copia ou baixa um arquivo para assets/user/ e mede a midia
  validate <id>                               confere o plano; erros bloqueiam a aprovacao
  review <id> --result READY|NEEDS_CHANGES [--notes "..."]
  show <id>                                   grava videos/<id>/PLAN.md, o resumo do plano
  approve <id>                                aprova o plano (exige revisao READY e custo dentro do teto)
  spec <id>                                   grava composition/SPEC.md a partir do plano
  start <id>                                  produtor: abre uma execucao
  finish <id> --result RENDERED|BLOCKED|NEEDS_PLAN_CHANGE --note "..." [--render vNNN]
  deliver <id> --render vNNN                  diretor: registra a entrega
  revise <id> --reason "..." [--minor] [--auto]
                                              nova versao do plano; guarda a anterior.
                                              --auto: ajuste tecnico pedido pelo produtor (no maximo um seguido)
  diff <id> [--from N]                        o que mudou desde a versao anterior
  status <id>                                 situacao, aprovacao, custo, limites e renders
  list                                        todos os videos`;

const pad = (value) => String(value).padStart(3, "0");
const short = (hash) => (hash ? hash.slice(0, 12) : null);
const round = (value) => Math.round(value * 10000) / 10000;

function emptyPlan(id, title, config) {
  return {
    schema: "video-plan/v1",
    id,
    title,
    version: 1,
    brief: {
      request: "",
      goal: "",
      audience: "",
      language: config.defaults.language,
      tone: "",
      cta: null,
      must_include: [],
      must_avoid: [],
      assumptions: [],
      user_assets: [],
    },
    output: { width: config.defaults.width, height: config.defaults.height, fps: config.defaults.fps, duration_s: 0 },
    look: {
      medium: "",
      ground: { color: "", texture: "" },
      ink: "",
      accent: { color: "", where: "" },
      fonts: {
        display: { family: "Inter", weight: 900, size_px: 0, tracking_pct: 0 },
        body: { family: "Inter", weight: 400, size_px: 0, tracking_pct: 0 },
      },
      depth: "",
      grid: "",
    },
    objects: [],
    motion: { enter: "", move: "", exit: "", camera: "nenhuma", stagger_frames: 0, transition_default: "" },
    audio: {
      narration: { enabled: false },
      music: { enabled: false },
      sfx: { enabled: false },
      captions: { enabled: false },
    },
    scenes: [],
    banned: [],
    budget: { cap_usd: config.budget.default_cap_usd },
    notes_for_producer: "",
  };
}

const freshReview = (version) => ({ version, rounds: 0, result: null, plan_hash: null, notes: null, at: null });
const freshProduction = (version) => ({ version, runs: 0, renders: 0, last_result: null, render: null, note: null });

function changelog(id, line) {
  appendFileSync(videoPaths(id).changelog, `- ${now().slice(0, 10)} ${line}\n`, "utf8");
}

function requireValidated(state, plan) {
  const hash = hashPlan(plan);
  if (!state.validation || state.validation.plan_hash !== hash) {
    throw new UserError("o plano mudou desde a ultima validacao: rode validate");
  }
  if (!state.validation.ok) throw new UserError("o plano tem erros de validacao: corrija e rode validate");
  return hash;
}

function findRender(state, name, version) {
  const render = state.renders.find((entry) => entry.name === name);
  if (!render) throw new UserError(`render ${name} nao existe neste video`);
  if (render.plan_version !== version) throw new UserError(`render ${name} e da versao ${render.plan_version}, o plano esta na ${version}`);
  if (!render.checks?.ok) throw new UserError(`render ${name} nao passou nas conferencias automaticas`);
  return render;
}

function spendSummary(paths, version) {
  const ledger = readJsonIfExists(paths.generations, { items: {} });
  let versionTotal = 0;
  let total = 0;
  for (const entry of Object.values(ledger.items ?? {})) {
    for (const attempt of entry.attempts ?? []) {
      const cost = Number(attempt.cost_usd ?? 0);
      total += cost;
      if (attempt.version === version) versionTotal += cost;
    }
  }
  return { version_usd: round(versionTotal), total_usd: round(total) };
}

async function download(url, target) {
  const response = await fetch(url, {
    redirect: "follow",
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) kiro-video-workflow" },
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new UserError(`download falhou: HTTP ${response.status} em ${url}`);
  const length = Number(response.headers.get("content-length") ?? 0);
  if (length > MAX_DOWNLOAD_BYTES) throw new UserError(`arquivo grande demais (${Math.round(length / 1e6)} MB)`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > MAX_DOWNLOAD_BYTES) throw new UserError("arquivo grande demais");
  if (buffer.length === 0) throw new UserError("o download veio vazio");
  const type = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (type.startsWith("text/html")) throw new UserError(`o link devolveu uma pagina HTML, nao um arquivo: ${url}`);
  writeFileSync(target, buffer);
  return { type, bytes: buffer.length, final_url: response.url };
}

const commands = {
  new(id, flags) {
    const config = loadConfig();
    const paths = videoPaths(id);
    const title = typeof flags.title === "string" ? flags.title : id;
    if (existsSync(paths.dir)) {
      const state = readJsonIfExists(paths.state);
      const plan = readJsonIfExists(paths.plan);
      const empty = state?.status === "DRAFT" && (!plan || !Array.isArray(plan.scenes) || plan.scenes.length === 0);
      if (!empty) throw new UserError(`videos/${id} ja existe com um plano. Para alterar, use revise; para um video novo, escolha outro id`);
      if (plan && plan.title !== title) {
        plan.title = title;
        writeJson(paths.plan, plan);
      }
      for (const dir of [paths.userAssets, paths.renders, paths.history]) mkdirSync(dir, { recursive: true });
      printJson({ ok: true, id, reused: true, plan: rel(paths.plan), user_assets_dir: rel(paths.userAssets), next: "pasta em rascunho reaproveitada: preencha plan.json" });
      return;
    }
    for (const dir of [paths.userAssets, paths.renders, paths.history]) mkdirSync(dir, { recursive: true });
    writeJson(paths.plan, emptyPlan(id, title, config));
    const state = {
      id,
      status: "DRAFT",
      plan_version: 1,
      minor_version: false,
      last_revision_auto: false,
      validation: null,
      review: freshReview(1),
      approval: null,
      production: freshProduction(1),
      renders: [],
      delivered: null,
      events: [],
    };
    addEvent(state, "created");
    saveState(id, state);
    writeText(paths.changelog, `# ${title}\n\n`);
    changelog(id, "v1: criado.");
    printJson({
      ok: true,
      id,
      plan: rel(paths.plan),
      user_assets_dir: rel(paths.userAssets),
      next: "junte o material (asset --from ou --url), preencha plan.json e rode validate",
    });
  },

  async asset(id, flags) {
    const paths = videoPaths(id);
    if (!existsSync(paths.dir)) throw new UserError(`video "${id}" nao existe`);
    const hasFrom = typeof flags.from === "string" && flags.from.trim();
    const hasUrl = typeof flags.url === "string" && flags.url.trim();
    if (!hasFrom && !hasUrl) throw new UserError('use --from "<caminho do arquivo>" ou --url "<https://...>"');
    mkdirSync(paths.userAssets, { recursive: true });
    let name;
    let downloaded = null;
    let target;
    if (hasUrl) {
      const url = flags.url.trim();
      if (!/^https:\/\//i.test(url)) throw new UserError("so links https:// sao aceitos");
      const urlName = decodeURIComponent(new URL(url).pathname.split("/").filter(Boolean).pop() ?? "arquivo");
      const tmp = join(paths.userAssets, `.download-${process.pid}`);
      downloaded = await download(url, tmp);
      let base = typeof flags.name === "string" ? flags.name : urlName;
      if (!extname(base) && EXT_BY_TYPE[downloaded.type]) base += EXT_BY_TYPE[downloaded.type];
      name = safeFileName(base);
      target = join(paths.userAssets, name);
      if (existsSync(target) && flags.replace !== true && statSync(target).size !== downloaded.bytes) {
        throw new UserError(`assets/user/${name} ja existe com outro conteudo: use --name outro-nome.ext ou --replace`);
      }
      copyFileSync(tmp, target);
      rmSync(tmp, { force: true });
    } else {
      const source = resolve(flags.from.trim().replace(/^["']|["']$/g, ""));
      if (!existsSync(source) || !statSync(source).isFile()) throw new UserError(`arquivo nao encontrado: ${source}`);
      name = safeFileName(typeof flags.name === "string" ? flags.name : basename(source));
      target = join(paths.userAssets, name);
      if (existsSync(target) && statSync(target).size !== statSync(source).size && flags.replace !== true) {
        throw new UserError(`assets/user/${name} ja existe com outro conteudo: use --name outro-nome.ext ou --replace`);
      }
      copyFileSync(source, target);
    }
    const kind = KIND_BY_EXT[extname(name)] ?? "other";
    const probe = ["image", "video", "audio"].includes(kind) ? probeMedia(target) : null;
    const state = loadState(id);
    addEvent(state, "asset_added", { path: `assets/user/${name}`, kind, from: hasUrl ? flags.url : flags.from });
    saveState(id, state);
    printJson({
      ok: true,
      path: `assets/user/${name}`,
      kind,
      bytes: statSync(target).size,
      source_url: downloaded?.final_url,
      probe: probe && (kind === "image" ? { width: probe.width, height: probe.height } : probe),
      next: `abra o arquivo para conferir e registre em brief.user_assets: {"id": "...", "path": "assets/user/${name}", "kind": "${kind}", "notes": "..."}`,
    });
  },

  validate(id) {
    const config = loadConfig();
    const plan = loadPlan(id);
    const state = loadState(id);
    const result = validatePlan(plan, { id, config, videoDir: videoPaths(id).dir });
    if (plan.version !== state.plan_version) {
      result.errors.push({ path: "version", message: `deve ser ${state.plan_version}; a versao so muda com plan.mjs revise` });
    }
    const hash = hashPlan(plan);
    const ok = result.errors.length === 0;
    state.validation = { plan_hash: hash, ok, errors: result.errors.length, warnings: result.warnings.length, at: now() };
    addEvent(state, "validated", { ok, errors: result.errors.length, warnings: result.warnings.length });
    saveState(id, state);
    const paid = planItems(plan, config, videoPaths(id).dir).length > 0;
    printJson({
      ok,
      plan_hash: short(hash),
      paid_items: paid,
      errors: result.errors,
      warnings: result.warnings,
      next: !ok
        ? "corrija os erros e valide de novo"
        : paid
          ? `rode node tools/generate.mjs estimate ${id}; depois ${state.minor_version ? "aprove" : "chame o video-plan-reviewer"}`
          : state.minor_version
            ? "versao menor: aprove"
            : "chame o video-plan-reviewer",
    });
    if (!ok) process.exitCode = 1;
  },

  review(id, flags) {
    const result = String(flags.result ?? "").toUpperCase();
    if (!["READY", "NEEDS_CHANGES"].includes(result)) throw new UserError("--result READY ou NEEDS_CHANGES");
    const config = loadConfig();
    const plan = loadPlan(id);
    const state = loadState(id);
    const hash = requireValidated(state, plan);
    if (state.review.version !== plan.version) state.review = freshReview(plan.version);
    const max = config.limits.max_review_rounds;
    if (state.review.rounds >= max) {
      throw new UserError(`limite de ${max} revisoes nesta versao: siga com as pendencias registradas`);
    }
    state.review.rounds += 1;
    Object.assign(state.review, { result, plan_hash: hash, notes: flags.notes ?? null, at: now() });
    addEvent(state, "reviewed", { round: state.review.rounds, result });
    saveState(id, state);
    const exhausted = state.review.rounds >= max;
    printJson({
      ok: true,
      round: state.review.rounds,
      max_rounds: max,
      result,
      next:
        result === "READY"
          ? "rode show e approve"
          : exhausted
            ? "limite atingido: corrija o que puder, valide, estime e aprove"
            : "corrija, valide, estime e revise de novo",
    });
  },

  show(id) {
    const plan = loadPlan(id);
    const state = loadState(id);
    const paths = videoPaths(id);
    const estimate = readJsonIfExists(paths.estimate);
    writeText(paths.summary, planSummary(plan, state, estimate?.plan_hash === hashPlan(plan) ? estimate : null));
    printJson({ ok: true, file: rel(paths.summary) });
  },

  approve(id, flags) {
    const config = loadConfig();
    const plan = loadPlan(id);
    const state = loadState(id);
    const paths = videoPaths(id);
    if (state.status === "PRODUCING") throw new UserError("producao em andamento");
    const hash = requireValidated(state, plan);
    const review = state.review.version === plan.version ? state.review : freshReview(plan.version);
    const reviewed = review.result === "READY" && review.plan_hash === hash;
    const exhausted = review.rounds >= config.limits.max_review_rounds;
    if (!reviewed && !exhausted && !state.minor_version) {
      throw new UserError("este plano nao tem revisao READY: chame o video-plan-reviewer antes de aprovar");
    }
    const paid = planItems(plan, config, paths.dir).length > 0;
    let estimate = null;
    if (paid) {
      estimate = readJsonIfExists(paths.estimate);
      if (!estimate || estimate.plan_hash !== hash) throw new UserError(`custo nao estimado para este plano: rode node tools/generate.mjs estimate ${id}`);
      if (estimate.errors.length > 0) throw new UserError("a estimativa tem itens com erro: corrija o plano");
      if (!estimate.fits) throw new UserError(`custo acima do teto: reservar US$ ${estimate.reserve_usd} com teto de US$ ${estimate.cap_usd}`);
    }
    const basis = flags.by === "user" ? "usuario" : config.budget.approval === "auto" ? "automatica (dentro do teto)" : "usuario";
    state.approval = {
      plan_hash: hash,
      version: plan.version,
      at: now(),
      basis: `${basis}; ${reviewed ? "revisao READY" : exhausted ? "limite de revisoes" : "versao menor"}`,
      estimate_usd: estimate?.to_spend_usd ?? 0,
      cap_usd: estimate?.cap_usd ?? plan.budget?.cap_usd ?? config.budget.default_cap_usd,
    };
    state.status = "APPROVED";
    if (state.production.version !== plan.version) state.production = freshProduction(plan.version);
    addEvent(state, "approved", { version: plan.version, plan_hash: short(hash), estimate_usd: state.approval.estimate_usd });
    saveState(id, state);
    changelog(id, `v${plan.version}: aprovado (${state.approval.basis}; custo estimado US$ ${state.approval.estimate_usd}).`);
    printJson({ ok: true, status: "APPROVED", version: plan.version, plan_hash: short(hash), estimate_usd: state.approval.estimate_usd, next: "chame o video-producer" });
  },

  spec(id) {
    const config = loadConfig();
    const plan = loadPlan(id);
    const paths = videoPaths(id);
    if (!existsSync(paths.composition)) throw new UserError(`composition/ nao existe: rode node tools/hf.mjs ${id} init`);
    const file = join(paths.composition, "SPEC.md");
    writeText(file, hyperframesSpec(plan, { hash: hashPlan(plan), source: rel(paths.plan), config, videoDir: paths.dir }));
    printJson({ ok: true, file: rel(file) });
  },

  start(id) {
    const config = loadConfig();
    const plan = loadPlan(id);
    const state = loadState(id);
    if (!approvalIsValid(state, plan)) {
      throw new UserError("plano sem aprovacao valida (mudou depois de aprovado ou nunca foi aprovado). Pare com BLOCKED.");
    }
    if (state.production.version !== plan.version) state.production = freshProduction(plan.version);
    const maxRuns = config.limits.max_producer_runs_per_version;
    if (state.production.runs >= maxRuns) {
      throw new UserError(`limite de ${maxRuns} execucoes do produtor nesta versao. Pare com BLOCKED.`);
    }
    state.production.runs += 1;
    state.status = "PRODUCING";
    addEvent(state, "production_started", { run: state.production.runs, version: plan.version });
    saveState(id, state);
    const paths = videoPaths(id);
    const hasComposition = existsSync(paths.composition);
    const paid = planItems(plan, config, paths.dir).length > 0;
    printJson({
      ok: true,
      run: state.production.runs,
      max_runs: maxRuns,
      renders_left: config.limits.max_renders_per_version - state.production.renders,
      plan_version: plan.version,
      composition_exists: hasComposition,
      paid_items: paid,
      next: [
        hasComposition ? `projeto existente: node tools/plan.mjs diff ${id} e altere so o que mudou` : `node tools/hf.mjs ${id} init`,
        `node tools/plan.mjs spec ${id}`,
        paid ? `node tools/generate.mjs run ${id}` : null,
      ]
        .filter(Boolean)
        .join("; depois "),
    });
  },

  finish(id, flags) {
    const result = String(flags.result ?? "").toUpperCase();
    if (!["RENDERED", "BLOCKED", "NEEDS_PLAN_CHANGE"].includes(result)) {
      throw new UserError("--result RENDERED, BLOCKED ou NEEDS_PLAN_CHANGE");
    }
    if (typeof flags.note !== "string" || !flags.note.trim()) throw new UserError('--note "o que aconteceu" e obrigatorio');
    const plan = loadPlan(id);
    const state = loadState(id);
    if (state.status !== "PRODUCING") throw new UserError("nenhuma execucao aberta (rode start)");
    let render = null;
    if (result === "RENDERED") {
      if (typeof flags.render !== "string") throw new UserError("--render vNNN e obrigatorio com RENDERED");
      render = findRender(state, flags.render, plan.version).name;
    }
    state.status = result;
    Object.assign(state.production, { last_result: result, render, note: flags.note });
    addEvent(state, "production_finished", { result, render, note: flags.note });
    saveState(id, state);
    printJson({ ok: true, status: result, render });
  },

  deliver(id, flags) {
    if (typeof flags.render !== "string") throw new UserError("--render vNNN e obrigatorio");
    const plan = loadPlan(id);
    const state = loadState(id);
    const paths = videoPaths(id);
    if (state.status !== "RENDERED") throw new UserError(`situacao ${state.status}: so um video RENDERED pode ser entregue`);
    if (!approvalIsValid(state, plan)) throw new UserError("o plano mudou depois da aprovacao");
    const render = findRender(state, flags.render, plan.version);
    const spend = spendSummary(paths, plan.version);
    state.status = "DELIVERED";
    state.delivered = {
      render: render.name,
      path: render.path,
      variants: (render.variants ?? []).filter((variant) => variant.ok).map((variant) => variant.path),
      version: plan.version,
      cost_usd: spend.version_usd,
      at: now(),
    };
    addEvent(state, "delivered", state.delivered);
    saveState(id, state);
    changelog(id, `v${plan.version}: entregue ${render.path}${state.delivered.variants.length ? ` e ${state.delivered.variants.join(", ")}` : ""} (custo US$ ${spend.version_usd}).`);
    printJson({
      ok: true,
      status: "DELIVERED",
      file: render.path,
      variants: state.delivered.variants,
      duration_s: render.probe?.duration_s,
      cost_usd: spend.version_usd,
      cost_total_usd: spend.total_usd,
    });
  },

  revise(id, flags) {
    if (typeof flags.reason !== "string" || !flags.reason.trim()) throw new UserError('--reason "o que o usuario pediu" e obrigatorio');
    const plan = loadPlan(id);
    const state = loadState(id);
    if (state.status === "PRODUCING") throw new UserError("producao em andamento");
    const auto = flags.auto === true || flags.auto === "true";
    if (auto && state.last_revision_auto === true) {
      throw new UserError("a versao atual ja veio de um ajuste automatico: resolva com o usuario");
    }
    const paths = videoPaths(id);
    mkdirSync(paths.history, { recursive: true });
    const saved = join(paths.history, `plan.v${pad(plan.version)}.json`);
    copyFileSync(paths.plan, saved);
    plan.version += 1;
    writeJson(paths.plan, plan);
    const minor = auto || flags.minor === true || flags.minor === "true";
    Object.assign(state, {
      status: "DRAFT",
      plan_version: plan.version,
      minor_version: minor,
      last_revision_auto: auto,
      validation: null,
      approval: null,
      review: freshReview(plan.version),
      production: freshProduction(plan.version),
    });
    addEvent(state, "revised", { version: plan.version, minor, auto, reason: flags.reason });
    saveState(id, state);
    changelog(id, `v${plan.version}: ${flags.reason}${auto ? " (ajuste automatico)" : minor ? " (alteracao menor)" : ""}`);
    printJson({
      ok: true,
      version: plan.version,
      previous: rel(saved),
      minor,
      auto,
      next: "edite plan.json so no que o pedido muda (midia ja gerada com os mesmos parametros e reaproveitada sem custo); depois validate",
    });
  },

  diff(id, flags) {
    const plan = loadPlan(id);
    const from = flags.from ? Number(flags.from) : plan.version - 1;
    if (!Number.isInteger(from) || from < 1) {
      printJson({ from: null, to: plan.version, changes: [], note: "primeira versao: nada para comparar" });
      return;
    }
    const previous = readJson(join(videoPaths(id).history, `plan.v${pad(from)}.json`));
    const changes = [];
    diffValues(previous, plan, "", changes);
    printJson({ from, to: plan.version, changes: changes.filter((change) => change.path !== "version") });
  },

  status(id) {
    const config = loadConfig();
    const plan = loadPlan(id);
    const state = loadState(id);
    const paths = videoPaths(id);
    const hash = hashPlan(plan);
    const last = state.renders.at(-1) ?? null;
    const estimate = readJsonIfExists(paths.estimate);
    printJson({
      id,
      title: plan.title,
      status: state.status,
      version: plan.version,
      plan_hash: short(hash),
      validated: state.validation?.plan_hash === hash ? state.validation.ok : "plano mudou desde a validacao",
      review: { rounds: state.review.rounds, max: config.limits.max_review_rounds, result: state.review.result, current: state.review.plan_hash === hash },
      approval_valid: approvalIsValid(state, plan),
      cost: {
        cap_usd: Math.min(Number(plan.budget?.cap_usd ?? config.budget.default_cap_usd), config.budget.max_cap_usd),
        estimate_current: estimate?.plan_hash === hash,
        estimate_to_spend_usd: estimate?.plan_hash === hash ? estimate.to_spend_usd : null,
        spent: spendSummary(paths, plan.version),
      },
      production: {
        runs: state.production.runs,
        max_runs: config.limits.max_producer_runs_per_version,
        renders: state.production.renders,
        max_renders: config.limits.max_renders_per_version,
        last_result: state.production.last_result,
        note: state.production.note,
      },
      last_render: last && {
        name: last.name,
        path: last.path,
        version: last.plan_version,
        ok: last.checks?.ok,
        frames: last.frames_dir,
        variants: (last.variants ?? []).map((variant) => ({ name: variant.name, path: variant.path, ok: variant.ok })),
      },
      delivered: state.delivered,
      composition_exists: existsSync(paths.composition),
    });
  },

  list() {
    if (!existsSync(VIDEOS_DIR)) return printJson([]);
    const rows = [];
    for (const entry of readdirSync(VIDEOS_DIR, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const stateFile = join(VIDEOS_DIR, entry.name, "state.json");
      if (!existsSync(stateFile)) continue;
      const state = readJson(stateFile);
      const plan = readJsonIfExists(join(VIDEOS_DIR, entry.name, "plan.json"));
      rows.push({
        id: entry.name,
        title: plan?.title ?? null,
        status: state.status,
        version: state.plan_version,
        scenes: Array.isArray(plan?.scenes) ? plan.scenes.length : 0,
        delivered: state.delivered?.path ?? null,
      });
    }
    printJson(rows);
  },
};

/** Structural diff; arrays of objects with an `id` are matched by id (scenes, texts, assets). */
function diffValues(before, after, path, changes) {
  const clip = (value) => {
    const text = JSON.stringify(value);
    return text && text.length > 240 ? `${text.slice(0, 240)}...` : value;
  };
  if (Array.isArray(before) && Array.isArray(after)) {
    const keyed = (list) => list.length > 0 && list.every((item) => item && typeof item === "object" && typeof item.id === "string");
    if (keyed(before) && keyed(after)) {
      const oldById = new Map(before.map((item) => [item.id, item]));
      const newById = new Map(after.map((item) => [item.id, item]));
      for (const [key, item] of oldById) {
        if (!newById.has(key)) changes.push({ path: `${path}[${key}]`, change: "removido", before: clip(item) });
      }
      for (const [key, item] of newById) {
        if (!oldById.has(key)) changes.push({ path: `${path}[${key}]`, change: "adicionado", after: clip(item) });
        else diffValues(oldById.get(key), item, `${path}[${key}]`, changes);
      }
      return;
    }
  }
  const bothObjects =
    before && after && typeof before === "object" && typeof after === "object" && !Array.isArray(before) && !Array.isArray(after);
  if (bothObjects) {
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      diffValues(before[key], after[key], path ? `${path}.${key}` : key, changes);
    }
    return;
  }
  if (JSON.stringify(before) !== JSON.stringify(after)) {
    changes.push({ path, change: "alterado", before: clip(before), after: clip(after) });
  }
}

main(async () => {
  const [command, ...rest] = process.argv.slice(2);
  const { positional, flags } = parseArgs(rest, ["minor", "replace", "auto"]);
  if (!command || command === "help" || command === "--help" || !commands[command]) {
    console.log(USAGE);
    if (command && !commands[command] && command !== "help" && command !== "--help") process.exitCode = 1;
    return;
  }
  if (command === "list") return commands.list();
  const id = positional[0];
  if (!id) throw new UserError(`informe o id do video. ${command === "new" ? 'Ex.: new meu-video --title "Meu video"' : ""}`);
  return commands[command](id, flags);
});
