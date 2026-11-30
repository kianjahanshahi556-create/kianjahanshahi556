import { useState } from 'react';
import { ApiError, generateVideo, type VideoResult } from '../api';

const STYLES = [
  { id: 'cinematic', label: 'سینمایی' },
  { id: 'neon', label: 'نئون' },
  { id: 'realistic', label: 'واقع‌گرا' },
  { id: 'anime', label: 'انیمه' },
  { id: '3d', label: 'سه‌بعدی' },
];

const ASPECTS = [
  { id: 'landscape', label: 'افقی ۱۶:۹' },
  { id: 'portrait', label: 'عمودی ۹:۱۶' },
  { id: 'square', label: 'مربع ۱:۱' },
];

const IDEAS = [
  'شهر آینده با ماشین‌های پرنده در غروب',
  'موج‌های اقیانوس در نور فیروزه‌ای',
  'سفر در فضای عمیق میان ستاره‌ها',
];

export default function VideoPanel() {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('cinematic');
  const [aspect, setAspect] = useState('landscape');
  const [seconds, setSeconds] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VideoResult | null>(null);

  async function submit() {
    const text = prompt.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    try {
      const data = await generateVideo({ prompt: text, style, aspect, seconds });
      setResult(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ساخت ویدیو انجام نشد.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h1>ساخت ویدیو</h1>
        <span className="chip-soft">ویدیو</span>
      </div>

      <div className="field">
        <label htmlFor="vid-prompt">ویدیو درباره‌ی چه باشد؟</label>
        <textarea
          id="vid-prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          rows={3}
          placeholder="مثال: پرواز آرام روی جنگل ابری هنگام طلوع، حرکت دوربین به جلو…"
        />
      </div>

      <div className="ideas">
        {IDEAS.map((idea) => (
          <button key={idea} type="button" className="chip" onClick={() => setPrompt(idea)}>
            {idea}
          </button>
        ))}
      </div>

      <div className="field">
        <span className="field-label">سبک</span>
        <div className="segmented wrap">
          {STYLES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={style === item.id ? 'seg active' : 'seg'}
              onClick={() => setStyle(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <span className="field-label">نسبت تصویر</span>
        <div className="segmented">
          {ASPECTS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={aspect === item.id ? 'seg active' : 'seg'}
              onClick={() => setAspect(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label htmlFor="vid-length">مدت: {seconds} ثانیه</label>
        <input
          id="vid-length"
          type="range"
          min={3}
          max={10}
          step={1}
          value={seconds}
          onChange={(event) => setSeconds(Number(event.target.value))}
        />
      </div>

      <button type="button" className="primary-btn" onClick={submit} disabled={busy || !prompt.trim()}>
        {busy ? (
          <>
            <span className="spinner" /> در حال ساختن ویدیو (۳۰ تا ۶۰ ثانیه)…
          </>
        ) : (
          '▶ بساز'
        )}
      </button>

      {error ? <div className="error-card">{error}</div> : null}

      {result ? (
        <div className="video-card">
          <video
            src={result.videoUrl}
            poster={result.poster}
            controls
            playsInline
            preload="metadata"
          />
          <div className="video-meta">
            <span>
              {result.seconds} ثانیه • {(result.bytes / 1024 / 1024).toFixed(2)} مگابایت
            </span>
            <a href={result.videoUrl} download="neon-video.mp4" className="mini-btn">
              دانلود ویدیو
            </a>
          </div>
          <p className="hint">{result.note}</p>
        </div>
      ) : null}

      <p className="hint">
        نکته: ویدیو از چند فریم تصویری تولیدشده با حرکت و تدوین سینمایی ساخته می‌شود؛ هرچه پرامپت
        دقیق‌تر باشد نتیجه بهتر است.
      </p>
    </section>
  );
}
