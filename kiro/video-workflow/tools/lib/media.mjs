// ffprobe / ffmpeg helpers shared by plan.mjs and hf.mjs.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

/** Duration, size and streams of a local media file, or null when ffprobe cannot read it. */
export function probeMedia(file) {
  const result = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration,size:stream=codec_type,codec_name,width,height,r_frame_rate", "-of", "json", file],
    { encoding: "utf8", windowsHide: true },
  );
  if (result.error || result.status !== 0) return null;
  let data;
  try {
    data = JSON.parse(result.stdout);
  } catch {
    return null;
  }
  const streams = data.streams ?? [];
  const video = streams.find((stream) => stream.codec_type === "video");
  const [num, den] = String(video?.r_frame_rate ?? "0/1").split("/").map(Number);
  const duration = Number(data.format?.duration);
  return {
    duration_s: Number.isFinite(duration) ? Math.round(duration * 1000) / 1000 : null,
    size_bytes: Number(data.format?.size ?? 0),
    width: video?.width ?? null,
    height: video?.height ?? null,
    fps: den ? Math.round((num / den) * 100) / 100 : null,
    video_codec: video?.codec_name ?? null,
    has_audio: streams.some((stream) => stream.codec_type === "audio"),
  };
}

/** One JPEG frame at `at` seconds, long side 1280 px. */
export function extractFrame(file, at, out, landscape) {
  const scale = landscape ? "scale=1280:-2" : "scale=-2:1280";
  const result = spawnSync(
    "ffmpeg",
    ["-v", "error", "-y", "-ss", String(at), "-i", file, "-frames:v", "1", "-vf", scale, "-q:v", "3", out],
    { encoding: "utf8", windowsHide: true },
  );
  return result.status === 0 && existsSync(out);
}
