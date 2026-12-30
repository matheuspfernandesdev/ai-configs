// Deterministic checks on videos/<id>/plan.json. Errors block approval; warnings are judged by the director.
// Model capabilities and prices are checked online by tools/generate.mjs estimate.
import { existsSync } from "node:fs";
import { isAbsolute, join, normalize, sep } from "node:path";
import { bundledSfxNames } from "./common.mjs";

export const SIZE_PRESETS = {
  "1920x1080": "landscape",
  "1080x1920": "portrait",
  "1080x1080": "square",
  "2560x1440": "landscape-1440p",
  "1440x2560": "portrait-1440p",
  "1440x1440": "square-1440p",
  "3840x2160": "landscape-4k",
  "2160x3840": "portrait-4k",
  "2160x2160": "square-4k",
};

export const BUNDLED_FONTS = [
  "Inter",
  "Montserrat",
  "Outfit",
  "Nunito",
  "Oswald",
  "League Gothic",
  "Archivo Black",
  "Space Mono",
  "IBM Plex Mono",
  "JetBrains Mono",
  "EB Garamond",
  "Playfair Display",
  "Source Code Pro",
  "Noto Sans JP",
  "Roboto",
  "Open Sans",
  "Lato",
  "Poppins",
];

export const MODES = ["code", "user_asset", "ai_video", "ai_image"];
export const SYNTH_RECIPES = ["sub_drop", "sub_hit", "noise_riser", "silence"];
const SFX_SOURCES = ["bundled", "user", "generated", "synth"];
const ASSET_KINDS = ["image", "video", "audio", "font", "logo", "other"];
const FPS_VALUES = [24, 25, 30, 50, 60];
const FIT_VALUES = ["blur", "crop"];
const HEX = /^#[0-9a-fA-F]{6}$/;
// TODO/TBD/FIXME only in capitals: "todo" is a common Portuguese word.
const PLACEHOLDER_CODE = /\b(TODO|TBD|FIXME)\b/;
const PLACEHOLDER_TEXT = /lorem ipsum|<preencher>|\{\{[^}]*\}\}/i;
const KNOWN_TOP_LEVEL = [
  "schema",
  "id",
  "title",
  "version",
  "brief",
  "output",
  "look",
  "objects",
  "motion",
  "audio",
  "scenes",
  "banned",
  "budget",
  "notes_for_producer",
];

export const countWords = (text) =>
  String(text ?? "")
    .split(/\s+/)
    .filter((token) => /[\p{L}\p{N}]/u.test(token)).length;

const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
export const aspectOf = (width, height) => {
  const divisor = gcd(width, height);
  return `${width / divisor}:${height / divisor}`;
};

export function validatePlan(plan, { id, config, videoDir }) {
  const errors = [];
  const warnings = [];
  const error = (path, message) => errors.push({ path, message });
  const warn = (path, message) => warnings.push({ path, message });

  const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const isText = (value, min = 1) => typeof value === "string" && value.trim().length >= min;
  const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
  const needText = (value, path, min = 1, hint = "") => {
    if (!isText(value, min)) error(path, `obrigatorio (texto${min > 1 ? ` com ${min}+ caracteres` : ""})${hint}`);
  };
  const needObject = (value, path) => {
    if (!isObject(value)) {
      error(path, "obrigatorio (objeto)");
      return false;
    }
    return true;
  };
  const needArray = (value, path) => {
    if (!Array.isArray(value)) {
      error(path, "obrigatorio (lista)");
      return false;
    }
    return true;
  };
  const insideVideo = (relPath, path) => {
    if (!isText(relPath)) {
      error(path, "obrigatorio (caminho relativo a pasta do video)");
      return false;
    }
    const clean = normalize(relPath);
    if (isAbsolute(relPath) || clean.startsWith(`..${sep}`) || clean === "..") {
      error(path, `"${relPath}" precisa ser relativo a videos/${id}/ e ficar dentro dela`);
      return false;
    }
    if (!existsSync(join(videoDir, clean))) {
      error(path, `arquivo nao existe: videos/${id}/${relPath.replace(/\\/g, "/")}`);
      return false;
    }
    return true;
  };
  // Every user file the composition uses comes from assets/user/, which hf.mjs copies into the composition.
  const userFile = (relPath, path) => {
    if (isText(relPath) && !relPath.replace(/\\/g, "/").startsWith("assets/user/")) {
      error(path, `"${relPath}" precisa ficar em assets/user/ (use plan.mjs asset para copiar ou baixar o arquivo)`);
      return false;
    }
    return insideVideo(relPath, path);
  };

  if (!isObject(plan)) {
    error("$", "o plano precisa ser um objeto JSON");
    return { errors, warnings };
  }

  for (const key of Object.keys(plan)) {
    if (!KNOWN_TOP_LEVEL.includes(key)) warn(key, "campo desconhecido; o produtor pode ignora-lo");
  }

  // Placeholders anywhere mean the plan is not finished.
  const scan = (value, path) => {
    if (typeof value === "string") {
      if (PLACEHOLDER_CODE.test(value) || PLACEHOLDER_TEXT.test(value)) error(path, `texto provisorio encontrado: "${value.slice(0, 60)}"`);
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => scan(item, `${path}[${index}]`));
    } else if (isObject(value)) {
      for (const [key, item] of Object.entries(value)) scan(item, path ? `${path}.${key}` : key);
    }
  };
  scan(plan, "");

  if (plan.schema !== "video-plan/v1") error("schema", 'deve ser "video-plan/v1"');
  if (plan.id !== id) error("id", `deve ser "${id}" (nome da pasta)`);
  needText(plan.title, "title");
  if (!Number.isInteger(plan.version) || plan.version < 1) error("version", "inteiro >= 1 (controlado por plan.mjs revise)");

  // brief
  const userAssets = new Map();
  if (needObject(plan.brief, "brief")) {
    const brief = plan.brief;
    needText(brief.request, "brief.request", 10, " - copie o pedido do usuario");
    needText(brief.goal, "brief.goal", 10);
    needText(brief.audience, "brief.audience");
    if (!isText(brief.language) || !/^[a-z]{2}(-[A-Z]{2})?$/.test(brief.language)) {
      error("brief.language", 'codigo de idioma, ex.: "pt-BR"');
    }
    needText(brief.tone, "brief.tone");
    if (!(brief.cta === null || isText(brief.cta))) error("brief.cta", "texto exato da chamada final, ou null");
    for (const key of ["must_include", "must_avoid", "assumptions"]) {
      if (needArray(brief[key], `brief.${key}`)) {
        brief[key].forEach((item, index) => {
          if (!isText(item)) error(`brief.${key}[${index}]`, "texto nao vazio");
        });
      }
    }
    if (needArray(brief.user_assets, "brief.user_assets")) {
      brief.user_assets.forEach((asset, index) => {
        const path = `brief.user_assets[${index}]`;
        if (!isObject(asset)) return error(path, "objeto {id, path, kind, notes}");
        if (!isText(asset.id) || !/^[a-z0-9][a-z0-9_-]*$/.test(asset.id)) {
          error(`${path}.id`, "id curto: minusculas, numeros, - ou _");
        } else if (userAssets.has(asset.id)) {
          error(`${path}.id`, `id repetido: ${asset.id}`);
        } else {
          userAssets.set(asset.id, asset);
        }
        userFile(asset.path, `${path}.path`);
        if (!ASSET_KINDS.includes(asset.kind)) error(`${path}.kind`, `um de: ${ASSET_KINDS.join(", ")}`);
      });
    }
  }

  // output
  let fps = 30;
  let duration = null;
  let shortSide = 1080;
  let outputAspect = "16:9";
  if (needObject(plan.output, "output")) {
    const { width, height } = plan.output;
    if (!SIZE_PRESETS[`${width}x${height}`]) {
      error("output", `tamanho ${width}x${height} nao suportado. Use: ${Object.keys(SIZE_PRESETS).join(", ")}`);
    } else {
      shortSide = Math.min(width, height);
      outputAspect = aspectOf(width, height);
    }
    if (!FPS_VALUES.includes(plan.output.fps)) error("output.fps", `um de: ${FPS_VALUES.join(", ")}`);
    else fps = plan.output.fps;
    if (!isNumber(plan.output.duration_s) || plan.output.duration_s <= 0 || plan.output.duration_s > 600) {
      error("output.duration_s", "segundos, entre 0 e 600");
    } else {
      duration = plan.output.duration_s;
    }
    if (plan.output.variants !== undefined && needArray(plan.output.variants, "output.variants")) {
      const names = new Set();
      plan.output.variants.forEach((variant, index) => {
        const path = `output.variants[${index}]`;
        if (!isObject(variant)) return error(path, 'objeto {name, width, height, fit}, ex.: {"name": "9x16", "width": 1080, "height": 1920, "fit": "blur"}');
        if (!isText(variant.name) || !/^[a-z0-9][a-z0-9x_-]*$/i.test(variant.name)) error(`${path}.name`, 'nome curto, ex.: "9x16"');
        else if (names.has(variant.name)) error(`${path}.name`, `nome repetido: ${variant.name}`);
        else names.add(variant.name);
        if (!SIZE_PRESETS[`${variant.width}x${variant.height}`]) error(path, `tamanho ${variant.width}x${variant.height} nao suportado`);
        if (!FIT_VALUES.includes(variant.fit)) error(`${path}.fit`, '"blur" (video inteiro com fundo desfocado) ou "crop" (recorte)');
        if (variant.focus_x !== undefined && (!isNumber(variant.focus_x) || variant.focus_x < 0 || variant.focus_x > 1)) {
          error(`${path}.focus_x`, "entre 0 (esquerda) e 1 (direita); 0.5 e o centro");
        }
      });
    }
  }
  const frame = 1 / fps;
  const minTextPx = Math.ceil(shortSide * 0.026);

  // look
  if (needObject(plan.look, "look")) {
    const look = plan.look;
    needText(look.medium, "look.medium", 20, " - o meio visual com numeros (material, textura, luz, lente)");
    if (needObject(look.ground, "look.ground")) {
      if (!HEX.test(look.ground.color ?? "")) error("look.ground.color", "cor hex #RRGGBB");
      needText(look.ground.texture, "look.ground.texture", 1, ' - use "nenhuma" se nao houver');
    }
    if (!HEX.test(look.ink ?? "")) error("look.ink", "cor hex #RRGGBB");
    if (needObject(look.accent, "look.accent")) {
      if (!HEX.test(look.accent.color ?? "")) error("look.accent.color", "cor hex #RRGGBB");
      needText(look.accent.where, "look.accent.where");
    }
    if (needObject(look.fonts, "look.fonts")) {
      for (const role of ["display", "body"]) {
        const font = look.fonts[role];
        const path = `look.fonts.${role}`;
        if (!needObject(font, path)) continue;
        needText(font.family, `${path}.family`);
        if (!Number.isInteger(font.weight) || font.weight < 100 || font.weight > 900 || font.weight % 100 !== 0) {
          error(`${path}.weight`, "100 a 900, de 100 em 100");
        }
        if (!isNumber(font.size_px) || font.size_px <= 0) error(`${path}.size_px`, "tamanho em px");
        else if (font.size_px < minTextPx) {
          warn(`${path}.size_px`, `${font.size_px}px fica abaixo do minimo legivel (${minTextPx}px neste formato)`);
        }
        if (font.tracking_pct !== undefined && !isNumber(font.tracking_pct)) error(`${path}.tracking_pct`, "numero (%)");
        if (isText(font.family) && !BUNDLED_FONTS.includes(font.family)) {
          if (font.file === undefined) {
            error(`${path}.file`, `"${font.family}" nao vem com o HyperFrames: baixe o arquivo (plan.mjs asset --url) ou use uma de: ${BUNDLED_FONTS.join(", ")}`);
          } else {
            userFile(font.file, `${path}.file`);
          }
        }
      }
    }
    needText(look.depth, "look.depth", 1, ' - sombra, grao, vinheta com numeros, ou "plano"');
    needText(look.grid, "look.grid");
    for (const key of ["generation_style", "generation_negative"]) {
      if (look[key] !== undefined && typeof look[key] !== "string") error(`look.${key}`, "texto");
    }
  }

  if (plan.objects !== undefined && needArray(plan.objects, "objects")) {
    plan.objects.forEach((object, index) => {
      if (!isObject(object) || !isText(object.name) || !isText(object.description, 10)) {
        error(`objects[${index}]`, "objeto {name, description} com descricao concreta");
      }
    });
  }

  // motion
  if (needObject(plan.motion, "motion")) {
    for (const key of ["enter", "move", "exit", "transition_default"]) needText(plan.motion[key], `motion.${key}`);
    if (typeof plan.motion.camera !== "string") error("motion.camera", 'texto (use "nenhuma" se a camera nao se mexe)');
    if (!Number.isInteger(plan.motion.stagger_frames) || plan.motion.stagger_frames < 0) {
      error("motion.stagger_frames", "inteiro >= 0");
    }
  }

  // audio
  const audio = isObject(plan.audio) ? plan.audio : null;
  if (!audio) error("audio", "obrigatorio (objeto)");
  const flag = (section) => (audio && isObject(audio[section]) ? audio[section].enabled === true : false);
  if (audio) {
    for (const section of ["narration", "music", "sfx", "captions"]) {
      if (!isObject(audio[section]) || typeof audio[section].enabled !== "boolean") {
        error(`audio.${section}.enabled`, "obrigatorio (true ou false)");
      }
    }
    const narration = audio.narration ?? {};
    if (narration.enabled === true) {
      if (!["kokoro", "user", "generated"].includes(narration.source)) {
        error("audio.narration.source", '"generated" (voz por IA, centavos), "kokoro" (local, gratis) ou "user" (arquivo do usuario)');
      }
      if (narration.source === "kokoro") {
        needText(narration.voice, "audio.narration.voice", 1, " - ex.: pf_dora, pm_alex");
        const language = plan.brief?.language ?? "";
        if (isText(narration.voice) && language.startsWith("pt") && !narration.voice.startsWith("p")) {
          warn("audio.narration.voice", `voz "${narration.voice}" nao e de portugues (vozes pt-BR do Kokoro comecam com "p")`);
        }
      }
      if (narration.source === "generated") {
        needText(narration.voice, "audio.narration.voice", 1, ` - ex.: ${config.models.narration_voices_pt_br?.[0] ?? "pt-BR-Luana:MAI-Voice-2.1-Flash"}`);
        if (narration.model !== undefined && !isText(narration.model)) error("audio.narration.model", "id do modelo de voz");
      }
      if (narration.source === "user") userFile(narration.file, "audio.narration.file");
      if (narration.speed !== undefined && narration.speed !== null && (!isNumber(narration.speed) || narration.speed < 0.5 || narration.speed > 2)) {
        error("audio.narration.speed", "entre 0.5 e 2");
      }
    }
    const music = audio.music ?? {};
    if (music.enabled === true) {
      if (music.source === "user") userFile(music.file, "audio.music.file");
      else if (music.source === "generated") {
        needText(music.prompt, "audio.music.prompt", 30, " - so a musica: genero, instrumentos, BPM, clima, estrutura com tempos");
        if (music.model !== undefined && !isText(music.model)) error("audio.music.model", "id do modelo de musica");
        if (music.duration_s !== undefined && (!isNumber(music.duration_s) || music.duration_s <= 0)) error("audio.music.duration_s", "segundos");
      } else error("audio.music.source", '"generated" (musica por IA) ou "user" (arquivo do usuario)');
      if (!isNumber(music.gain_db) || music.gain_db > 0 || music.gain_db < -40) error("audio.music.gain_db", "entre -40 e 0 dB");
      if (typeof music.duck_under_voice !== "boolean") error("audio.music.duck_under_voice", "true ou false");
      if (music.start_s !== undefined && (!isNumber(music.start_s) || music.start_s < 0)) error("audio.music.start_s", "segundos >= 0");
    }
    const captions = audio.captions ?? {};
    if (captions.enabled === true) {
      needText(captions.style, "audio.captions.style");
      if (narration.enabled !== true) error("audio.captions.enabled", "legendas precisam de narracao ligada");
    }
  }

  // scenes
  const sfxNames = bundledSfxNames();
  const aiImageScenes = new Set(
    (Array.isArray(plan.scenes) ? plan.scenes : []).filter((scene) => scene?.mode === "ai_image").map((scene) => scene.id),
  );
  let narrationWords = 0;
  if (needArray(plan.scenes, "scenes")) {
    if (plan.scenes.length === 0) error("scenes", "pelo menos uma cena");
    const seen = new Set();
    let expectedStart = 0;
    let sumDurations = 0;
    plan.scenes.forEach((scene, index) => {
      const path = `scenes[${index}]`;
      if (!isObject(scene)) return error(path, "objeto de cena");
      const label = isText(scene.id) ? scene.id : path;
      if (!isText(scene.id) || !/^s\d{2}$/.test(scene.id)) error(`${path}.id`, 'formato "s01", "s02"...');
      else if (seen.has(scene.id)) error(`${path}.id`, `id repetido: ${scene.id}`);
      else {
        seen.add(scene.id);
        if (scene.id !== `s${String(index + 1).padStart(2, "0")}`) warn(`${path}.id`, "ids fora de sequencia");
      }

      const sceneDuration = scene.duration_s;
      if (!isNumber(scene.start_s)) error(`${label}.start_s`, "segundos");
      else if (Math.abs(scene.start_s - expectedStart) > frame / 2) {
        error(`${label}.start_s`, `deveria ser ${round(expectedStart)} (inicio + duracao da cena anterior)`);
      }
      if (!isNumber(sceneDuration) || sceneDuration < 0.5) error(`${label}.duration_s`, "segundos, minimo 0.5");
      else {
        expectedStart = (isNumber(scene.start_s) ? scene.start_s : expectedStart) + sceneDuration;
        sumDurations += sceneDuration;
        if (sceneDuration > 10) warn(`${label}.duration_s`, "cena longa: garanta uma mudanca visivel a cada 2-4 s");
      }

      needText(scene.purpose, `${label}.purpose`);
      if (!MODES.includes(scene.mode)) error(`${label}.mode`, `um de: ${MODES.join(", ")}`);
      needText(scene.mode_reason, `${label}.mode_reason`);
      needText(scene.visual, `${label}.visual`, 40, " - o que aparece, onde (% do quadro), tamanho e material");
      needText(scene.hero_move, `${label}.hero_move`);

      if (scene.mode === "ai_video" || scene.mode === "ai_image") {
        const g = scene.generation;
        const gPath = `${label}.generation`;
        if (needObject(g, gPath)) {
          needText(g.prompt, `${gPath}.prompt`, 40, " - descricao visual completa, em ingles");
          if (isText(g.prompt) && (g.prompt.match(/[ãõçáéíóúâêô]/gi) ?? []).length > 6) {
            warn(`${gPath}.prompt`, "prompt em portugues: modelos de imagem e video seguem melhor prompts em ingles");
          }
          if (g.model !== undefined && !isText(g.model)) error(`${gPath}.model`, "id do modelo no OpenRouter");
          if (!isText(g.aspect_ratio)) error(`${gPath}.aspect_ratio`, `obrigatorio, ex.: "${outputAspect}"`);
          else if (g.aspect_ratio !== outputAspect) warn(`${gPath}.aspect_ratio`, `difere do video (${outputAspect}): a imagem sera cortada ou ficara com bordas`);
          if (g.negative_prompt !== undefined && typeof g.negative_prompt !== "string") error(`${gPath}.negative_prompt`, "texto");
          if (g.seed !== undefined && g.seed !== null && !Number.isInteger(g.seed)) error(`${gPath}.seed`, "inteiro");
          if (scene.mode === "ai_video") {
            needText(g.resolution, `${gPath}.resolution`, 1, ' - ex.: "720p"');
            if (!Number.isInteger(g.duration_s) || g.duration_s < 1) error(`${gPath}.duration_s`, "segundos inteiros gerados pelo modelo");
            if (g.generate_audio !== undefined && typeof g.generate_audio !== "boolean") error(`${gPath}.generate_audio`, "true ou false");
            const use = isObject(g.use) ? g.use : {};
            const start = isNumber(use.start_s) ? use.start_s : 0;
            const speed = isNumber(use.speed) ? use.speed : 1;
            if (use.speed !== undefined && (!isNumber(use.speed) || use.speed < 0.5 || use.speed > 2)) error(`${gPath}.use.speed`, "entre 0.5 e 2");
            if (use.start_s !== undefined && (!isNumber(use.start_s) || use.start_s < 0)) error(`${gPath}.use.start_s`, "segundos >= 0");
            if (Number.isInteger(g.duration_s) && isNumber(sceneDuration)) {
              const available = (g.duration_s - start) / speed;
              if (available + 0.05 < sceneDuration) {
                error(`${gPath}.duration_s`, `o clipe cobre ${round(available)} s da cena de ${sceneDuration} s: gere mais segundos, comece antes ou reduza a velocidade`);
              }
            }
            if (g.first_frame !== undefined && g.first_frame !== null) {
              const asset = userAssets.get(g.first_frame);
              if (asset && !["image", "logo"].includes(asset.kind)) error(`${gPath}.first_frame`, `"${g.first_frame}" nao e uma imagem`);
              if (!asset && !aiImageScenes.has(g.first_frame)) error(`${gPath}.first_frame`, `"${g.first_frame}" nao e um material do usuario nem uma cena ai_image`);
            }
          } else if (g.resolution !== undefined && !isText(g.resolution)) {
            error(`${gPath}.resolution`, 'texto, ex.: "1K"');
          }
        }
      } else if (scene.generation !== undefined) {
        warn(`${label}.generation`, `ignorado: a cena esta em modo ${scene.mode}`);
      }

      if (needArray(scene.on_screen_text, `${label}.on_screen_text`)) {
        const textIds = new Set();
        scene.on_screen_text.forEach((item, textIndex) => {
          const textPath = `${label}.on_screen_text[${textIndex}]`;
          if (!isObject(item)) return error(textPath, "objeto {id, text, at_s, role}");
          if (!isText(item.id) || !/^[a-z0-9][a-z0-9_-]*$/.test(item.id)) error(`${textPath}.id`, 'id curto, ex.: "t1"');
          else if (textIds.has(item.id)) error(`${textPath}.id`, `id repetido na cena: ${item.id}`);
          else textIds.add(item.id);
          needText(item.text, `${textPath}.text`);
          needText(item.role, `${textPath}.role`, 1, " - ex.: display, body, label, cta");
          if (!isNumber(item.at_s) || item.at_s < 0 || (isNumber(sceneDuration) && item.at_s >= sceneDuration)) {
            error(`${textPath}.at_s`, "segundos desde o inicio da cena, dentro da cena");
          } else if (isText(item.text) && isNumber(sceneDuration)) {
            const need = 0.5 + 0.3 * countWords(item.text);
            const available = sceneDuration - item.at_s;
            if (need > available + 0.05) {
              warn(`${textPath}`, `precisa de ${round(need)} s para ser lido e fica ${round(available)} s na tela`);
            }
          }
        });
      }

      if (typeof scene.narration !== "string") error(`${label}.narration`, 'texto exato falado na cena ("" se nao houver)');
      else if (scene.narration.trim()) {
        if (!flag("narration")) error(`${label}.narration`, "narracao desligada em audio.narration, mas a cena tem fala");
        const words = countWords(scene.narration);
        narrationWords += words;
        if (isNumber(sceneDuration)) {
          const rate = words / sceneDuration;
          const target = config.defaults.narration_words_per_second;
          const max = config.defaults.narration_words_per_second_max;
          if (rate > max) error(`${label}.narration`, `${round(rate)} palavras/s: nao cabe em ${sceneDuration} s (maximo ${max})`);
          else if (rate > target * 1.04) warn(`${label}.narration`, `${round(rate)} palavras/s: corrido (ideal ${target})`);
        }
      }

      if (needArray(scene.sfx, `${label}.sfx`) && scene.sfx.length > 0) {
        if (!flag("sfx")) error(`${label}.sfx`, "efeitos desligados em audio.sfx, mas a cena pede efeitos");
        scene.sfx.forEach((item, sfxIndex) => {
          const sfxPath = `${label}.sfx[${sfxIndex}]`;
          if (!isObject(item)) return error(sfxPath, 'objeto, ex.: {"source": "bundled", "name": "whoosh-short", "at_s": 0.2}');
          const source = item.source ?? "bundled";
          if (!SFX_SOURCES.includes(source)) return error(`${sfxPath}.source`, `um de: ${SFX_SOURCES.join(", ")}`);
          if (source === "bundled" && !sfxNames.includes(item.name)) {
            error(`${sfxPath}.name`, `"${item.name}" nao existe na biblioteca. Use: ${sfxNames.join(", ")}`);
          }
          if (source === "user" && userAssets.get(item.asset ?? item.name)?.kind !== "audio") {
            error(`${sfxPath}.asset`, `"${item.asset ?? item.name}" precisa ser o id de um audio em brief.user_assets`);
          }
          if (source === "generated") {
            needText(item.prompt, `${sfxPath}.prompt`, 15, " - o som exato, em ingles, ex.: \"close deep lion roar, no music\"");
            if (!isNumber(item.duration_s) || item.duration_s < 0.5 || item.duration_s > 30) error(`${sfxPath}.duration_s`, "entre 0.5 e 30 s");
          }
          if (source === "synth") {
            if (!SYNTH_RECIPES.includes(item.recipe)) error(`${sfxPath}.recipe`, `um de: ${SYNTH_RECIPES.join(", ")}`);
            if (!isNumber(item.duration_s) || item.duration_s < 0.1 || item.duration_s > 30) error(`${sfxPath}.duration_s`, "entre 0.1 e 30 s");
            if (item.freq_hz !== undefined) {
              const freqs = Array.isArray(item.freq_hz) ? item.freq_hz : [item.freq_hz];
              if (!freqs.every((value) => isNumber(value) && value >= 20 && value <= 2000)) error(`${sfxPath}.freq_hz`, "Hz entre 20 e 2000 (lista [inicio, fim] no sub_drop)");
            }
          }
          if (!isNumber(item.at_s) || item.at_s < 0 || (isNumber(sceneDuration) && item.at_s >= sceneDuration)) {
            error(`${sfxPath}.at_s`, "segundos desde o inicio da cena, dentro da cena");
          }
          if (item.gain_db !== undefined && (!isNumber(item.gain_db) || item.gain_db > 6 || item.gain_db < -40)) {
            error(`${sfxPath}.gain_db`, "entre -40 e 6 dB");
          }
        });
      }
      needText(scene.transition_out, `${label}.transition_out`, 1, ' - ex.: "corte seco", "fim"');

      if (needArray(scene.assets, `${label}.assets`)) {
        scene.assets.forEach((assetId, assetIndex) => {
          if (!userAssets.has(assetId)) error(`${label}.assets[${assetIndex}]`, `"${assetId}" nao esta em brief.user_assets`);
        });
        if (scene.mode === "user_asset") {
          const visual = scene.assets.some((assetId) => ["image", "video", "logo"].includes(userAssets.get(assetId)?.kind));
          if (!visual) error(`${label}.assets`, "modo user_asset precisa de pelo menos uma imagem, video ou logo do usuario");
        }
      }

      if (!Array.isArray(scene.qa) || scene.qa.length === 0 || !scene.qa.every((item) => isText(item))) {
        error(`${label}.qa`, "lista de criterios verificaveis olhando um quadro");
      }
    });

    if (duration !== null && plan.scenes.length > 0 && Math.abs(sumDurations - duration) > frame / 2) {
      error("scenes", `as cenas somam ${round(sumDurations)} s, mas output.duration_s e ${duration} s`);
    }
    if (flag("narration") && narrationWords === 0) error("audio.narration", "narracao ligada, mas nenhuma cena tem fala");
  }

  if (!Array.isArray(plan.banned) || plan.banned.filter((item) => isText(item)).length < 3) {
    error("banned", "pelo menos 3 itens: os visuais padrao que este video nao pode ter");
  }

  if (needObject(plan.budget, "budget")) {
    if (!isNumber(plan.budget.cap_usd) || plan.budget.cap_usd < 0) error("budget.cap_usd", "teto em US$");
    else if (plan.budget.cap_usd > config.budget.max_cap_usd) {
      error("budget.cap_usd", `acima do teto maximo de US$ ${config.budget.max_cap_usd} (config/video-workflow.json)`);
    }
    if (plan.budget.estimated_usd !== undefined && (!isNumber(plan.budget.estimated_usd) || plan.budget.estimated_usd < 0)) {
      error("budget.estimated_usd", "estimativa em US$ (copie de generate.mjs estimate)");
    }
  }

  if (plan.notes_for_producer !== undefined && typeof plan.notes_for_producer !== "string") {
    error("notes_for_producer", "texto");
  }

  return { errors, warnings };
}

const round = (value) => Math.round(value * 100) / 100;
