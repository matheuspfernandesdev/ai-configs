// Documents generated from plan.json: PLAN.md (summary for the user) and SPEC.md (the producer's brief for HyperFrames).
import { countWords } from "./validate.mjs";
import { planItems, sfxFile, synthItems } from "./items.mjs";

const MODE_LABEL = { code: "código", user_asset: "material do usuário", ai_video: "clipe IA", ai_image: "imagem IA" };

const cell = (text) =>
  String(text ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/\|/g, "\\|")
    .trim() || "-";
const usd = (value) => `US$ ${Number(value ?? 0).toFixed(2).replace(".", ",")}`;
const seconds = (value) => `${Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} s`;

function audioLine(audio = {}) {
  const narration = !audio.narration?.enabled
    ? "sem narração"
    : audio.narration.source === "kokoro"
      ? `narração local Kokoro (voz ${audio.narration.voice})`
      : audio.narration.source === "generated"
        ? `narração por IA (${audio.narration.voice})`
        : "narração do arquivo do usuário";
  const music = !audio.music?.enabled
    ? "sem música"
    : audio.music.source === "generated"
      ? `música por IA (${audio.music.gain_db} dB)`
      : `música do usuário (${audio.music.gain_db} dB)`;
  const sfx = audio.sfx?.enabled ? "efeitos sonoros" : "sem efeitos";
  const captions = audio.captions?.enabled ? `legendas (${audio.captions.style})` : "sem legendas";
  return [narration, music, sfx, captions].join(" · ");
}

export function planSummary(plan, state, estimate) {
  const { brief = {}, output = {}, look = {}, scenes = [], budget = {} } = plan;
  const lines = [];
  lines.push(`# ${plan.title} (versão ${plan.version})`, "");
  const variants = (output.variants ?? []).map((variant) => `${variant.width}x${variant.height}`).join(", ");
  lines.push(
    `**Situação:** ${state.status} · **Formato:** ${output.width}x${output.height}${variants ? ` (+ ${variants})` : ""}, ${output.fps} fps, ${seconds(output.duration_s)} · **Idioma:** ${brief.language}`,
  );
  lines.push(`**Objetivo:** ${brief.goal}`);
  lines.push(`**Público:** ${brief.audience} · **Tom:** ${brief.tone}`);
  lines.push(`**Chamada final:** ${brief.cta ?? "nenhuma"}`, "");
  lines.push(`**Visual:** ${look.medium}`);
  lines.push(`Fundo ${look.ground?.color} (${look.ground?.texture}) · texto ${look.ink} · destaque ${look.accent?.color} (${look.accent?.where})`);
  const font = (f) => (f ? `${f.family} ${f.weight}, ${f.size_px}px` : "-");
  lines.push(`Títulos: ${font(look.fonts?.display)} · Texto: ${font(look.fonts?.body)}`, "");
  lines.push(`**Áudio:** ${audioLine(plan.audio)}`, "");
  const costById = new Map((estimate?.items ?? []).map((item) => [item.id, item]));
  lines.push("| Cena | Tempo | Modo | O que aparece | Texto na tela | Narração | Custo |");
  lines.push("|---|---|---|---|---|---|---|");
  for (const scene of scenes) {
    const start = Number(scene.start_s);
    const end = start + Number(scene.duration_s);
    const texts = (scene.on_screen_text ?? []).map((item) => `"${item.text}"`).join(" / ");
    const mode = scene.generation?.model && scene.mode.startsWith("ai_") ? `${MODE_LABEL[scene.mode]} (${scene.generation.model})` : MODE_LABEL[scene.mode] ?? scene.mode;
    const cost = costById.get(scene.id);
    lines.push(
      `| ${scene.id} | ${start}–${end} s | ${cell(mode)} | ${cell(scene.visual)} | ${cell(texts)} | ${cell(scene.narration ? `"${scene.narration}"` : "")} | ${cost ? usd(cost.estimate_usd) : "-"} |`,
    );
  }
  lines.push("");
  const extra = (estimate?.items ?? []).filter((item) => !scenes.some((scene) => scene.id === item.id));
  if (extra.length) {
    lines.push("**Áudio pago:** " + extra.map((item) => `${item.id} ${usd(item.estimate_usd)}`).join(" · "), "");
  }
  if (brief.assumptions?.length) {
    lines.push("**Suposições:**");
    for (const item of brief.assumptions) lines.push(`- ${item}`);
    lines.push("");
  }
  if (brief.user_assets?.length) {
    lines.push(`**Material usado:** ${brief.user_assets.map((asset) => `${asset.id} (${asset.path})`).join(", ")}`, "");
  }
  lines.push(
    estimate
      ? `**Custo estimado:** ${usd(estimate.to_spend_usd)} a gastar (reserva ${usd(estimate.reserve_usd)}; teto ${usd(estimate.cap_usd)})`
      : `**Custo estimado:** sem itens pagos (teto ${usd(budget.cap_usd)})`,
  );
  lines.push(`**Não pode aparecer:** ${(plan.banned ?? []).join("; ")}`, "");
  return `${lines.join("\n")}\n`;
}

export function hyperframesSpec(plan, { hash, source, config, videoDir }) {
  const { brief = {}, output = {}, look = {}, motion = {}, audio = {}, scenes = [] } = plan;
  const frames = Math.round(output.duration_s * output.fps);
  const toFrame = (value) => Math.round(value * output.fps);
  const items = new Map(planItems(plan, config, videoDir).map((item) => [item.id, item]));
  const synth = new Map(synthItems(plan).map((item) => [item.id, item]));
  const font = (role, f) =>
    `${role} ${f.family} ${f.weight}, ${f.size_px}px, tracking ${f.tracking_pct ?? 0}%${f.file ? ` (@font-face ${f.file})` : ""}`;
  const out = [];
  out.push(`GOAL:    ${brief.goal}`);
  out.push(`OUTPUT:  HyperFrames, ${output.width} x ${output.height}, ${output.fps} fps`);
  out.push(`TIME:    ${output.duration_s} s x ${output.fps} fps = ${frames} frames`);
  if (output.variants?.length) {
    out.push(`VARIANTS: ${output.variants.map((variant) => `${variant.name} ${variant.width}x${variant.height} (${variant.fit})`).join("; ")} - made from the render by hf.mjs; compose only the main size`);
  }
  out.push(`LANGUAGE: ${brief.language} (every on-screen text and narration exactly as written below)`);
  out.push(
    `LOOK:    ground ${look.ground?.color} (texture: ${look.ground?.texture}); ink ${look.ink}; accent ${look.accent?.color}, only: ${look.accent?.where};`,
  );
  out.push(`         ${font("display", look.fonts.display)}; ${font("body", look.fonts.body)};`);
  out.push(`         medium: ${look.medium}`);
  out.push(`         light and depth: ${look.depth}; grid: ${look.grid}`);
  if (plan.objects?.length) {
    out.push("OBJECTS:");
    for (const object of plan.objects) out.push(`  - ${object.name}: ${object.description}`);
  }
  out.push(
    `MOTION:  enter ${motion.enter}; move ${motion.move}; exit ${motion.exit}; camera ${motion.camera}; stagger ${motion.stagger_frames} frames; default transition ${motion.transition_default}`,
  );
  const sound = [];
  if (audio.narration?.enabled) {
    if (audio.narration.source === "kokoro") sound.push(`narration: local Kokoro, voice ${audio.narration.voice}, speed ${audio.narration.speed ?? 1}, one file per scene in assets/voice/<scene>.wav`);
    else if (audio.narration.source === "generated") sound.push("narration: generated files assets/gen/vo-<scene>.mp3 (one per scene with narration), each starting at scene start + 0.15 s");
    else sound.push(`narration: user file ${audio.narration.file}, starting at 0 s`);
  } else sound.push("narration: none");
  if (audio.music?.enabled) {
    const file = audio.music.source === "generated" ? "assets/gen/music.mp3" : audio.music.file;
    sound.push(`music: ${file} from ${audio.music.start_s ?? 0} s to the end, ${audio.music.gain_db} dB, fade in 1 s, fade out 1.5 s, duck under voice: ${audio.music.duck_under_voice}`);
  } else sound.push("music: none");
  sound.push(audio.sfx?.enabled ? "sfx: per shot below" : "sfx: none");
  sound.push(audio.captions?.enabled ? `captions: ${audio.captions.style}` : "captions: none");
  out.push(`SOUND:   ${sound.join("; ")}`);
  out.push("SHOTS:");
  for (const scene of scenes) {
    const start = Number(scene.start_s);
    const end = start + Number(scene.duration_s);
    out.push(`  ${scene.id}  frames ${toFrame(start)}-${toFrame(end) - 1} (${start}-${end} s)  ${scene.purpose}  [mode: ${scene.mode}]`);
    out.push(`       visual: ${scene.visual}`);
    const item = items.get(scene.id);
    if (item?.type === "video") {
      const use = scene.generation?.use ?? {};
      out.push(
        `       media: ${item.file} (generated ${item.params.duration} s clip, ${item.params.resolution}) as a full-frame <video>, object-fit cover, ${item.params.generate_audio ? 'data-has-audio="true" if the plan uses its sound, else muted' : "muted playsinline"}; data-media-start ${use.start_s ?? 0}, data-playback-rate ${use.speed ?? 1}, data-duration ${scene.duration_s}`,
      );
    } else if (item?.type === "image") {
      out.push(`       media: ${item.file} (generated still) full-frame, animated by the hero move below`);
    }
    out.push(`       hero move: ${scene.hero_move}`);
    for (const text of scene.on_screen_text ?? []) {
      out.push(`       reads (${text.role}, at +${text.at_s} s, id ${text.id ?? "-"}): "${text.text}"`);
    }
    if (scene.narration) {
      const voice = audio.narration?.source === "generated" ? ` -> assets/gen/vo-${scene.id}.mp3` : audio.narration?.source === "kokoro" ? ` -> assets/voice/${scene.id}.wav` : "";
      out.push(`       says (${countWords(scene.narration)} words)${voice}: "${scene.narration}"`);
    }
    if (scene.sfx?.length) {
      const sounds = scene.sfx.map((sfx, index) => {
        const file = sfxFile(plan, scene, sfx, index);
        const id = `${scene.id}-${index + 1}`;
        const note = sfx.source === "synth" ? ` (synth ${synth.get(`synth-${id}`)?.spec.recipe ?? sfx.recipe}, made by hf.mjs synth)` : sfx.source === "generated" ? " (generated)" : "";
        return `${file} at +${sfx.at_s} s${sfx.gain_db !== undefined ? ` (${sfx.gain_db} dB)` : ""}${note}`;
      });
      out.push(`       sound: ${sounds.join("; ")}`);
    }
    if (scene.assets?.length) {
      const assets = scene.assets.map((id) => {
        const asset = brief.user_assets?.find((entry) => entry.id === id);
        return asset ? `${id} = ${asset.path} (${asset.kind})${asset.notes ? `: ${asset.notes}` : ""}` : id;
      });
      out.push(`       assets: ${assets.join("; ")}`);
    }
    out.push(`       handoff: ${scene.transition_out}`);
  }
  out.push("BANNED:");
  for (const item of plan.banned ?? []) out.push(`  - ${item}`);
  out.push("QA:");
  for (const scene of scenes) {
    const mid = Math.round((Number(scene.start_s) + Number(scene.duration_s) / 2) * 100) / 100;
    out.push(`  ${scene.id} @ ${mid} s:`);
    for (const item of scene.qa ?? []) out.push(`    - ${item}`);
  }
  if (brief.must_include?.length) out.push(`MUST INCLUDE: ${brief.must_include.join("; ")}`);
  if (brief.must_avoid?.length) out.push(`MUST AVOID: ${brief.must_avoid.join("; ")}`);
  if (plan.notes_for_producer) out.push(`NOTES:   ${plan.notes_for_producer}`);
  out.push("");
  out.push(`SOURCE:  generated from ${source} version ${plan.version} (plan ${hash.slice(0, 12)}). Edit the plan, never this file.`);
  out.push("PATHS:   every assets/... path is relative to the composition folder. hf.mjs copies assets/user and assets/gen there; sfx and synth add assets/sfx and assets/synth.");
  return `${out.join("\n")}\n`;
}
