// Paid generation items derived from a plan. One place decides ids, file names and the
// parameter hash, so plan.mjs, generate.mjs and documents.mjs always agree.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { canonical } from "./common.mjs";

const short = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);
const fileHash = (path) => (existsSync(path) ? createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 16) : "missing");

export function styledPrompt(plan, generation) {
  const style = String(plan.look?.generation_style ?? "").trim();
  const negatives = [plan.look?.generation_negative, generation.negative_prompt]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(", ");
  const parts = [];
  if (style) parts.push(style);
  parts.push(String(generation.prompt ?? "").trim());
  if (negatives) parts.push(`Avoid: ${negatives}.`);
  return parts.join("\n\n");
}

/** Path (relative to the video folder) of an image used as a first frame: a user asset or an ai_image scene. */
export function frameSource(plan, ref) {
  if (!ref) return null;
  const asset = (plan.brief?.user_assets ?? []).find((entry) => entry.id === ref);
  if (asset) return { kind: "asset", path: asset.path };
  const scene = (plan.scenes ?? []).find((entry) => entry.id === ref && entry.mode === "ai_image");
  if (scene) return { kind: "item", item: scene.id, path: `assets/gen/${scene.id}.png` };
  return { kind: "unknown", path: null };
}

/** Every paid item in the plan, in generation order (images first, so they can seed video first frames). */
export function planItems(plan, config, videoDir) {
  const items = [];
  const scenes = Array.isArray(plan.scenes) ? plan.scenes : [];
  const models = config.models;

  for (const scene of scenes) {
    if (scene.mode !== "ai_image" || !scene.generation) continue;
    const g = scene.generation;
    items.push({
      id: scene.id,
      type: "image",
      scene: scene.id,
      model: g.model ?? models.image,
      file: `assets/gen/${scene.id}.png`,
      params: { prompt: styledPrompt(plan, g), aspect_ratio: g.aspect_ratio, resolution: g.resolution ?? "1K", seed: g.seed ?? null },
    });
  }

  for (const scene of scenes) {
    if (scene.mode !== "ai_video" || !scene.generation) continue;
    const g = scene.generation;
    const frame = frameSource(plan, g.first_frame);
    items.push({
      id: scene.id,
      type: "video",
      scene: scene.id,
      model: g.model ?? models.video,
      file: `assets/gen/${scene.id}.mp4`,
      first_frame: frame,
      params: {
        prompt: styledPrompt(plan, g),
        duration: g.duration_s,
        resolution: g.resolution,
        aspect_ratio: g.aspect_ratio,
        generate_audio: g.generate_audio === true,
        seed: g.seed ?? null,
      },
    });
  }

  const narration = plan.audio?.narration ?? {};
  if (narration.enabled === true && narration.source === "generated") {
    for (const scene of scenes) {
      if (typeof scene.narration !== "string" || !scene.narration.trim()) continue;
      items.push({
        id: `vo-${scene.id}`,
        type: "tts",
        scene: scene.id,
        model: narration.model ?? models.narration,
        file: `assets/gen/vo-${scene.id}.mp3`,
        params: {
          input: scene.narration.trim(),
          voice: narration.voice ?? null,
          speed: narration.speed ?? null,
          instructions: narration.instructions ?? null,
        },
      });
    }
  }

  for (const scene of scenes) {
    (Array.isArray(scene.sfx) ? scene.sfx : []).forEach((sfx, index) => {
      if (!sfx || sfx.source !== "generated") return;
      items.push({
        id: `sfx-${scene.id}-${index + 1}`,
        type: "sfx",
        scene: scene.id,
        model: sfx.model ?? models.sfx,
        file: `assets/gen/sfx-${scene.id}-${index + 1}.mp3`,
        params: { input: String(sfx.prompt ?? "").trim(), duration_s: sfx.duration_s },
      });
    });
  }

  const music = plan.audio?.music ?? {};
  if (music.enabled === true && music.source === "generated") {
    items.push({
      id: "music",
      type: "music",
      scene: null,
      model: music.model ?? models.music,
      file: "assets/gen/music.mp3",
      params: { prompt: String(music.prompt ?? "").trim(), duration_s: music.duration_s ?? plan.output?.duration_s ?? null },
    });
  }

  // The hash covers everything that changes the output, including the first-frame image itself.
  const byId = new Map(items.map((item) => [item.id, item]));
  for (const item of items) {
    let frameKey = null;
    if (item.first_frame?.kind === "asset" && item.first_frame.path) frameKey = fileHash(join(videoDir, item.first_frame.path));
    if (item.first_frame?.kind === "item") frameKey = byId.get(item.first_frame.item)?.hash ?? "pending";
    item.hash = short(canonical({ type: item.type, model: item.model, params: item.params, frame: frameKey }));
  }
  return items;
}

/** Synthesized (free, local) sound effects: rendered by hf.mjs synth into the composition. */
export function synthItems(plan) {
  const list = [];
  for (const scene of Array.isArray(plan.scenes) ? plan.scenes : []) {
    (Array.isArray(scene.sfx) ? scene.sfx : []).forEach((sfx, index) => {
      if (sfx?.source !== "synth") return;
      list.push({ id: `synth-${scene.id}-${index + 1}`, scene: scene.id, file: `assets/synth/${scene.id}-${index + 1}.wav`, spec: sfx });
    });
  }
  return list;
}

/** Where a scene's sound effect lives inside the composition. */
export function sfxFile(plan, scene, sfx, index) {
  const source = sfx?.source ?? "bundled";
  if (source === "bundled") return `assets/sfx/${sfx.name}.mp3`;
  if (source === "generated") return `assets/gen/sfx-${scene.id}-${index + 1}.mp3`;
  if (source === "synth") return `assets/synth/${scene.id}-${index + 1}.wav`;
  if (source === "user") {
    const asset = (plan.brief?.user_assets ?? []).find((entry) => entry.id === (sfx.asset ?? sfx.name));
    return asset?.path ?? null;
  }
  return null;
}
