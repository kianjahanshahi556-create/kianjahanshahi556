import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';

/**
 * Turns a list of still frames into a short cinematic mp4 using ffmpeg
 * (slow zoom on each frame + cross-fade between frames).
 */
export async function renderVideo({
  frames,
  output,
  width = 1280,
  height = 720,
  fps = 30,
  duration = 6,
  transition = 0.7,
}) {
  if (!Array.isArray(frames) || frames.length === 0) {
    throw new Error('no_frames');
  }

  const count = frames.length;
  const perFrame = Math.max(1.2, duration / count);
  const totalFrames = Math.max(2, Math.round(perFrame * fps));

  const args = ['-y'];
  for (const frame of frames) {
    args.push('-loop', '1', '-t', perFrame.toFixed(3), '-i', frame);
  }

  const filters = [];
  for (let i = 0; i < count; i += 1) {
    filters.push(
      `[${i}:v]scale=${width}:${height}:force_original_aspect_ratio=increase,` +
        `crop=${width}:${height},` +
        `zoompan=z='min(zoom+0.0013,1.16)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':` +
        `d=${totalFrames}:s=${width}x${height}:fps=${fps},` +
        `setsar=1,format=yuv420p[v${i}]`,
    );
  }

  let lastLabel = 'v0';
  for (let i = 1; i < count; i += 1) {
    const offset = Math.max(0, (perFrame - transition) * i);
    filters.push(
      `[${lastLabel}][v${i}]xfade=transition=fade:duration=${transition}:offset=${offset.toFixed(3)}[x${i}]`,
    );
    lastLabel = `x${i}`;
  }

  args.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    `[${lastLabel}]`,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    output,
  );

  await new Promise((resolve, reject) => {
    const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 8000) stderr = stderr.slice(-8000);
    });
    proc.on('error', (error) => {
      reject(
        error && error.code === 'ENOENT'
          ? new Error('ffmpeg_missing')
          : error,
      );
    });
    proc.on('close', (code) => {
      if (code === 0) resolve(undefined);
      else reject(new Error(`ffmpeg_failed: ${stderr.slice(-1200)}`));
    });
  });

  const stat = await fs.stat(output);
  return { bytes: stat.size, duration: perFrame * count, perFrame };
}
