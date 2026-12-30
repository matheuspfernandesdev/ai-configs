// OpenRouter client for the video workflow: key lookup, HTTP with retries, public catalogs and price lookup.
// Only tools/generate.mjs spends money; this module never prints the key.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { CACHE_DIR, UserError, writeJson } from "./common.mjs";

// Tests only: point the client at a local mock server. Accepted only for 127.0.0.1, and then the
// real key is never read, so it cannot be sent anywhere except openrouter.ai.
const TEST_BASE = process.env.VIDEO_WORKFLOW_TEST_API;
export const TEST_MODE = typeof TEST_BASE === "string" && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(TEST_BASE);
export const API = TEST_MODE ? `${TEST_BASE}/api/v1` : "https://openrouter.ai/api/v1";
const CATALOG_FILE = join(CACHE_DIR, TEST_MODE ? "openrouter-catalog.test.json" : "openrouter-catalog.json");
const HEADERS = { "HTTP-Referer": "https://kiro.dev", "X-Title": "kiro-video-workflow" };

// ---------------------------------------------------------------- key

/** The key from the environment or, on Windows, from the user's saved variables (no restart needed). */
export function readKey(config) {
  if (TEST_MODE) return "test-key";
  const name = config.openrouter.key_env;
  const fromEnv = process.env[name];
  if (fromEnv && fromEnv.trim()) return fromEnv.trim();
  if (process.platform === "win32") {
    for (const hive of ["HKCU\\Environment", "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment"]) {
      const result = spawnSync("reg", ["query", hive, "/v", name], { encoding: "utf8", windowsHide: true });
      if (result.status !== 0) continue;
      for (const line of result.stdout.split(/\r?\n/)) {
        const match = line.trim().match(/^(\S+)\s+REG_(?:EXPAND_)?SZ\s+(.+)$/);
        if (match && match[1] === name && match[2].trim()) return match[2].trim();
      }
    }
  }
  return null;
}

export function requireKey(config) {
  const key = readKey(config);
  if (!key) {
    throw new UserError(
      `chave ${config.openrouter.key_env} nao encontrada. O usuario precisa salvar a chave do OpenRouter (README.md, secao Chave do OpenRouter).`,
    );
  }
  return key;
}

// ---------------------------------------------------------------- http

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function explain(status, text) {
  let message = text;
  try {
    const body = JSON.parse(text);
    message = body?.error?.message ?? body?.message ?? text;
    const raw = body?.error?.metadata?.raw;
    if (raw && typeof raw === "string") message = `${message} (${raw.slice(0, 300)})`;
  } catch {
    // plain text body
  }
  const hint = {
    400: "pedido invalido para este modelo (parametro nao suportado ou conteudo recusado)",
    401: "chave invalida",
    402: "sem credito no OpenRouter",
    403: "limite de gasto da chave atingido ou acesso bloqueado",
    404: "modelo ou recurso inexistente",
    408: "tempo esgotado no provedor",
    429: "limite de requisicoes; tente de novo em instantes",
  }[status];
  return `HTTP ${status}${hint ? ` (${hint})` : ""}: ${String(message).slice(0, 600)}`;
}

export class ApiError extends Error {
  constructor(status, text) {
    super(explain(status, text));
    this.status = status;
    this.body = text;
  }
}

/**
 * One request to the OpenRouter API. GETs retry on 429/5xx; POSTs retry only when `retry` is set
 * (never for video submissions, which could create a second paid job).
 */
export async function api(method, path, { key, body, timeoutMs = 120_000, retry = method === "GET", as = "json" } = {}) {
  const url = /^https?:\/\//.test(path) ? path : `${API}${path}`;
  if (!url.startsWith(`${API}/`)) throw new UserError(`URL fora da API do OpenRouter: ${url}`);
  const headers = { ...HEADERS };
  if (key) headers.Authorization = `Bearer ${key}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const attempts = retry ? 4 : 1;
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: "error",
        signal: controller.signal,
      });
      if (response.ok) {
        if (as === "response") return response;
        if (as === "buffer") return { buffer: Buffer.from(await response.arrayBuffer()), headers: response.headers };
        const text = await response.text();
        try {
          return JSON.parse(text);
        } catch {
          throw new ApiError(response.status, `resposta nao e JSON: ${text.slice(0, 200)}`);
        }
      }
      const text = await response.text();
      lastError = new ApiError(response.status, text);
      if (!(response.status === 429 || response.status >= 500) || attempt === attempts) throw lastError;
    } catch (error) {
      if (error instanceof ApiError || error instanceof UserError) {
        if (error instanceof ApiError && (error.status === 429 || error.status >= 500) && attempt < attempts) {
          lastError = error;
        } else throw error;
      } else {
        lastError = new ApiError(0, error.name === "AbortError" ? "tempo esgotado" : error.message);
        if (attempt === attempts) throw lastError;
      }
    } finally {
      clearTimeout(timer);
    }
    await sleep(2000 * attempt * attempt);
  }
  throw lastError;
}

// ---------------------------------------------------------------- catalogs

function readCache() {
  if (!existsSync(CATALOG_FILE)) return {};
  try {
    return JSON.parse(readFileSync(CATALOG_FILE, "utf8"));
  } catch {
    return {};
  }
}

/** Public catalogs (no key, no cost), cached for config.openrouter.catalog_cache_min minutes. */
export async function catalog(config, { refresh = false } = {}) {
  const maxAge = config.openrouter.catalog_cache_min * 60_000;
  const cached = readCache();
  const fresh = cached.at && Date.now() - Date.parse(cached.at) < maxAge && existsSync(CATALOG_FILE) && statSync(CATALOG_FILE).size > 0;
  if (fresh && !refresh) return cached;
  const [video, speechModels, speechPricing, images] = await Promise.all([
    api("GET", "/videos/models"),
    api("GET", "/audio/speech/models"),
    api("GET", "/models?output_modalities=speech"),
    api("GET", "/images/models"),
  ]);
  const data = {
    at: new Date().toISOString(),
    video: video.data ?? [],
    speech: speechModels.data ?? [],
    speech_pricing: Object.fromEntries((speechPricing.data ?? []).map((model) => [model.id, model.pricing ?? {}])),
    images: (images.data ?? []).map((model) => ({ id: model.id, name: model.name, supported_parameters: model.supported_parameters })),
    image_endpoints: cached.image_endpoints ?? {},
  };
  writeJson(CATALOG_FILE, data);
  return data;
}

/** Per-endpoint image details (pricing lines and parameters), fetched once per model and cached. */
export async function imageEndpoints(config, modelId) {
  const data = await catalog(config);
  if (data.image_endpoints?.[modelId]) return data.image_endpoints[modelId];
  const detail = await api("GET", `/images/models/${modelId}/endpoints`);
  data.image_endpoints = { ...(data.image_endpoints ?? {}), [modelId]: detail.endpoints ?? [] };
  writeJson(CATALOG_FILE, data);
  return data.image_endpoints[modelId];
}

// ---------------------------------------------------------------- pricing

const normRes = (value) => String(value ?? "").trim().toLowerCase();

/**
 * USD per second for a video request, from the model's pricing_skus. Returns null when the model
 * prices by tokens or the SKU is unknown (the plan must then pick another model).
 */
export function videoPrice(model, { resolution, audio, frameImages = 0 }) {
  const skus = model.pricing_skus ?? {};
  const has = (key) => skus[key] !== undefined && skus[key] !== null && skus[key] !== "";
  const num = (key) => Number(skus[key]);
  const res = normRes(resolution);
  const words = audio ? ["with_audio"] : ["without_audio", "with_audio"];
  const usdKeys = [];
  for (const word of words) usdKeys.push(`duration_seconds_${word}_${res}`, `duration_seconds_${word}`);
  usdKeys.push(`duration_seconds_${res}`, `duration_seconds`);
  if (frameImages > 0) usdKeys.unshift(`reference_duration_seconds_${res}`);
  const centKeys = [
    `cents_per_video_output_second_${res}`,
    `cents_per_second_output_high_${res}`,
    `cents_per_second_output_${res}`,
    `cents_per_second_output_low_${res}`,
    `cents_per_second_output`,
  ];
  let perSecond = null;
  let sku = null;
  for (const key of usdKeys) {
    if (has(key)) {
      perSecond = num(key);
      sku = key;
      break;
    }
  }
  if (perSecond === null) {
    for (const key of centKeys) {
      if (has(key)) {
        perSecond = num(key) / 100;
        sku = key;
        break;
      }
    }
  }
  if (perSecond === null || !Number.isFinite(perSecond)) return null;
  let perRequest = 0;
  if (frameImages > 0) {
    if (has("cents_per_image_input")) perRequest += (num("cents_per_image_input") / 100) * frameImages;
    if (has("reference_input_images")) perRequest += num("reference_input_images") * frameImages;
    if (has("reference_images")) perRequest += num("reference_images") * frameImages;
  }
  const minimum = has("minimum_cents_per_generation") ? num("minimum_cents_per_generation") / 100 : 0;
  return { per_second: perSecond, per_request: perRequest, minimum, sku };
}

/** USD per generated image from the endpoint pricing lines, or null when it is priced by tokens. */
export function imagePrice(endpoints, resolution) {
  const res = normRes(resolution);
  let best = null;
  for (const endpoint of endpoints ?? []) {
    const lines = (endpoint.pricing ?? []).filter((line) => line.billable === "output_image" && line.unit === "image");
    if (lines.length === 0) continue;
    const exact = lines.find((line) => normRes(line.variant) === res);
    const plain = lines.find((line) => !line.variant);
    const line = exact ?? plain ?? lines.reduce((a, b) => (Number(a.cost_usd) >= Number(b.cost_usd) ? a : b));
    const cost = Number(line.cost_usd);
    if (Number.isFinite(cost) && (best === null || cost > best)) best = cost;
  }
  return best;
}

/** Speech pricing: per input character (`prompt`) and per generated second (`completion`, Seed Audio). */
export function speechPrice(data, modelId) {
  const pricing = data.speech_pricing?.[modelId];
  if (!pricing) return null;
  const perChar = Number(pricing.prompt ?? 0);
  const perSecond = Number(pricing.completion ?? 0);
  if (!Number.isFinite(perChar) || !Number.isFinite(perSecond)) return null;
  return { per_char: perChar, per_second: perSecond };
}

/** The speech output parameters of a TTS model (voices, formats, speed range). */
export function speechParams(model) {
  const speech = (model?.output_modalities ?? []).find((entry) => entry.type === "speech") ?? {};
  return speech.supported_parameters ?? {};
}
