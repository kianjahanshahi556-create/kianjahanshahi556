import express from 'express';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import OpenAI from 'openai';
import { renderVideo } from './video.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const mediaDir = path.join(rootDir, 'data', 'media');

await fs.mkdir(mediaDir, { recursive: true });

const PORT = Number(process.env.PORT || 3000);
const API_KEY = (process.env.OPENAI_API_KEY || '').trim();
const BASE_URL = (process.env.OPENAI_BASE_URL || '').trim() || undefined;
const CHAT_MODEL = process.env.CHAT_MODEL || 'gpt-4o-mini';
const IMAGE_MODEL = process.env.IMAGE_MODEL || 'gpt-image-1';

const client = API_KEY ? new OpenAI({ apiKey: API_KEY, baseURL: BASE_URL }) : null;

const SYSTEM_PROMPT = [
  'تو «نئون» هستی، یک دستیار هوش مصنوعی فارسی‌زبان، باهوش، صمیمی و دقیق.',
  'همیشه فارسی روان جواب بده مگر اینکه کاربر زبان دیگری بخواهد.',
  'پاسخ‌ها را کوتاه، ساختارمند و کاربردی بنویس؛ برای کارهای فنی از فهرست و نمونه کد استفاده کن.',
  'اگر چیزی را نمی‌دانی صادق باش و حدس را به‌عنوان واقعیت جا نزن.',
  'هنگام ساخت پرامپت تصویر یا ویدیو، جزئیات بصری (نور، سبک، رنگ، لنز) را دقیق توصیف کن.',
].join(' ');

const ASPECTS = {
  square: { 'gpt-image-1': '1024x1024', 'dall-e-3': '1024x1024' },
  portrait: { 'gpt-image-1': '1024x1536', 'dall-e-3': '1024x1792' },
  landscape: { 'gpt-image-1': '1536x1024', 'dall-e-3': '1792x1024' },
};

const STYLES = {
  none: '',
  cinematic: 'cinematic film still, dramatic lighting, shallow depth of field, 35mm',
  neon: 'vaporwave neon cyberpunk aesthetic, glowing magenta and cyan lights, night city',
  anime: 'high quality anime illustration, clean line art, vibrant colors',
  realistic: 'hyper realistic photograph, natural light, ultra detailed, 85mm lens',
  art: 'digital painting, expressive brush strokes, rich color palette, concept art',
  '3d': '3d render, octane, soft studio lighting, glossy materials, high detail',
};

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use('/media', express.static(mediaDir, { maxAge: '1h', fallthrough: true }));

function missingKey(res) {
  res.status(503).json({
    error: 'missing_api_key',
    message:
      'کلید هوش مصنوعی روی سرور تنظیم نشده است. در Settings → Environment variables متغیر OPENAI_API_KEY را اضافه کنید.',
  });
  return false;
}

function cleanPrompt(value, max = 1200) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

function upstreamError(res, error, tag) {
  const status = error?.status && Number.isInteger(error.status) ? error.status : 502;
  const detail = error?.error?.message || error?.message || 'unknown error';
  console.error(`[${tag}]`, detail);
  const safeStatus = status >= 400 && status < 600 ? status : 502;
  res.status(safeStatus === 401 || safeStatus === 403 ? 502 : safeStatus).json({
    error: 'ai_provider_error',
    status,
    message:
      status === 401 || status === 403
        ? 'کلید هوش مصنوعی معتبر نیست یا دسترسی ندارد. کلید را در Settings بررسی کنید.'
        : status === 429
          ? 'سهمیه یا محدودیت درخواست هوش مصنوعی پر شده است. کمی بعد دوباره تلاش کنید.'
          : 'سرویس هوش مصنوعی پاسخ نداد. دوباره تلاش کنید.',
  });
}

async function saveBase64(b64, ext = 'png') {
  const name = `${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  const file = path.join(mediaDir, name);
  await fs.writeFile(file, Buffer.from(b64, 'base64'));
  return `/media/${name}`;
}

async function cleanupMedia(maxAgeMs = 6 * 60 * 60 * 1000) {
  try {
    const files = await fs.readdir(mediaDir);
    const now = Date.now();
    await Promise.all(
      files.map(async (name) => {
        const full = path.join(mediaDir, name);
        const stat = await fs.stat(full).catch(() => null);
        if (stat && now - stat.mtimeMs > maxAgeMs) {
          await fs.unlink(full).catch(() => {});
        }
      }),
    );
  } catch {
    /* ignore */
  }
}

/* ------------------------------- API ------------------------------- */

app.get('/api/status', (_req, res) => {
  res.json({
    ok: true,
    configured: Boolean(client),
    models: { chat: CHAT_MODEL, image: IMAGE_MODEL, video: `${IMAGE_MODEL} + ffmpeg` },
    features: { chat: Boolean(client), image: Boolean(client), video: Boolean(client) },
  });
});

app.post('/api/chat', async (req, res) => {
  if (!client) return missingKey(res);

  const incoming = Array.isArray(req.body?.messages) ? req.body.messages : null;
  if (!incoming) {
    return res.status(400).json({ error: 'bad_request', message: 'فهرست پیام‌ها ارسال نشده است.' });
  }

  const messages = incoming
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
    .slice(-20)
    .map((m) => ({ role: m.role, content: cleanPrompt(m.content, 4000) }))
    .filter((m) => m.content.length > 0);

  if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'bad_request', message: 'آخرین پیام باید از کاربر باشد.' });
  }

  try {
    const completion = await client.chat.completions.create({
      model: CHAT_MODEL,
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
      temperature: 0.8,
      max_tokens: 1200,
    });

    const reply = completion.choices?.[0]?.message?.content?.trim() || '';
    res.json({
      reply: reply || 'پاسخی دریافت نشد. دوباره تلاش کن.',
      model: completion.model || CHAT_MODEL,
      usage: completion.usage ?? null,
    });
  } catch (error) {
    upstreamError(res, error, 'chat');
  }
});

app.post('/api/image', async (req, res) => {
  if (!client) return missingKey(res);

  const prompt = cleanPrompt(req.body?.prompt);
  if (prompt.length < 2) {
    return res.status(400).json({ error: 'bad_request', message: 'توضیح تصویر را بنویسید.' });
  }

  const style = STYLES[req.body?.style] ?? '';
  const aspect = ASPECTS[req.body?.aspect] ? req.body.aspect : 'square';
  const size = ASPECTS[aspect][IMAGE_MODEL] || '1024x1024';
  const finalPrompt = style ? `${prompt}. Style: ${style}` : prompt;

  try {
    const params = {
      model: IMAGE_MODEL,
      prompt: finalPrompt,
      size,
      n: 1,
    };
    if (!IMAGE_MODEL.startsWith('gpt-image')) {
      params.response_format = 'b64_json';
    }

    const result = await client.images.generate(params);
    const item = result.data?.[0];
    let url = null;
    if (item?.b64_json) url = await saveBase64(item.b64_json);
    else if (item?.url) url = item.url;

    if (!url) {
      return res.status(502).json({ error: 'ai_provider_error', message: 'تصویری تولید نشد.' });
    }

    cleanupMedia();
    res.json({ images: [{ url, prompt: finalPrompt, size }], model: IMAGE_MODEL });
  } catch (error) {
    upstreamError(res, error, 'image');
  }
});

app.post('/api/video', async (req, res) => {
  if (!client) return missingKey(res);

  const prompt = cleanPrompt(req.body?.prompt);
  if (prompt.length < 2) {
    return res.status(400).json({ error: 'bad_request', message: 'توضیح ویدیو را بنویسید.' });
  }

  const style = STYLES[req.body?.style] ?? '';
  const aspect = ASPECTS[req.body?.aspect] ? req.body.aspect : 'landscape';
  const size = ASPECTS[aspect][IMAGE_MODEL] || '1024x1024';
  const seconds = Math.min(10, Math.max(3, Number(req.body?.seconds) || 6));
  const frameCount = 4;

  try {
    const frames = [];
    for (let i = 0; i < frameCount; i += 1) {
      const shot = `Shot ${i + 1} of ${frameCount} in one continuous cinematic sequence, slight camera move, consistent subject and lighting.`;
      const framePrompt = [prompt, style, shot].filter(Boolean).join('. ');
      const params = { model: IMAGE_MODEL, prompt: framePrompt, size, n: 1 };
      if (!IMAGE_MODEL.startsWith('gpt-image')) params.response_format = 'b64_json';

      const result = await client.images.generate(params);
      const item = result.data?.[0];
      if (item?.b64_json) {
        frames.push(await saveBase64(item.b64_json));
      } else if (item?.url) {
        const remote = await fetch(item.url);
        const buffer = Buffer.from(await remote.arrayBuffer());
        const name = `${Date.now()}-${randomUUID().slice(0, 8)}.png`;
        await fs.writeFile(path.join(mediaDir, name), buffer);
        frames.push(`/media/${name}`);
      }
    }

    if (frames.length === 0) {
      return res.status(502).json({ error: 'ai_provider_error', message: 'فریمی تولید نشد.' });
    }

    const localFrames = frames.map((url) =>
      url.startsWith('/media/') ? path.join(mediaDir, path.basename(url)) : url,
    );

    const fileName = `${Date.now()}-${randomUUID().slice(0, 8)}.mp4`;
    const output = path.join(mediaDir, fileName);

    const dims = size.split('x').map(Number);
    const width = Math.min(1280, Math.max(512, Math.round((dims[0] || 1024) / 2) * 2));
    const height = Math.min(1280, Math.max(512, Math.round((dims[1] || 1024) / 2) * 2));

    const meta = await renderVideo({
      frames: localFrames,
      output,
      width,
      height,
      duration: seconds,
    });

    cleanupMedia();
    res.json({
      videoUrl: `/media/${fileName}`,
      poster: frames[0],
      frames,
      seconds: Math.round(meta.duration * 10) / 10,
      bytes: meta.bytes,
      model: `${IMAGE_MODEL} + ffmpeg`,
      note: 'ویدیو از فریم‌های تولیدشده با حرکت سینمایی ساخته شده است.',
    });
  } catch (error) {
    if (error?.message === 'ffmpeg_missing') {
      return res.status(500).json({
        error: 'ffmpeg_missing',
        message: 'ابزار ساخت ویدیو روی سرور نصب نیست.',
      });
    }
    upstreamError(res, error, 'video');
  }
});

/* ----------------------------- static app ----------------------------- */

app.use(express.static(distDir, { index: false, fallthrough: true }));

app.use(async (req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/media')) {
    return next();
  }
  try {
    await fs.access(path.join(distDir, 'index.html'));
    res.sendFile(path.join(distDir, 'index.html'));
  } catch {
    res
      .status(404)
      .type('html')
      .send('<h1>نئون AI</h1><p>کلاینت ساخته نشده است. ابتدا <code>npm run build</code> را اجرا کنید.</p>');
  }
});

app.use((req, res) => {
  res.status(404).json({ error: 'not_found' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Neon AI listening on 0.0.0.0:${PORT} (ai configured: ${Boolean(client)})`);
});
