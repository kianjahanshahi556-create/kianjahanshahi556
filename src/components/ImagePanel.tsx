import { useState } from 'react';
import { ApiError, generateImage, type ImageResult } from '../api';

const STYLES = [
  { id: 'none', label: 'بدون سبک' },
  { id: 'cinematic', label: 'سینمایی' },
  { id: 'neon', label: 'نئون' },
  { id: 'realistic', label: 'واقع‌گرا' },
  { id: 'anime', label: 'انیمه' },
  { id: 'art', label: 'نقاشی دیجیتال' },
  { id: '3d', label: 'سه‌بعدی' },
];

const ASPECTS = [
  { id: 'square', label: '۱:۱' },
  { id: 'portrait', label: '۲:۳' },
  { id: 'landscape', label: '۳:۲' },
];

const IDEAS = [
  'گربه‌ای فضانورد روی سطح ماه، نور آبی نئون',
  'خیابان بارانی توکیو در شب با انعکاس چراغ‌ها',
  'کوهستان مه‌آلود در طلوع، سبک سینمایی',
];

export default function ImagePanel() {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('cinematic');
  const [aspect, setAspect] = useState('square');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ImageResult[]>([]);

  async function submit() {
    const text = prompt.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    try {
      const data = await generateImage({ prompt: text, style, aspect });
      setResults((prev) => [...data.images, ...prev]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'ساخت تصویر انجام نشد.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h1>ساخت عکس با هوش مصنوعی</h1>
        <span className="chip-soft">تصویر</span>
      </div>

      <div className="field">
        <label htmlFor="img-prompt">تصویر چه چیزی بسازم؟</label>
        <textarea
          id="img-prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          rows={3}
          placeholder="مثال: شهری سایبرپانک زیر باران نئون، زاویه دید سینمایی…"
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

      <button type="button" className="primary-btn" onClick={submit} disabled={busy || !prompt.trim()}>
        {busy ? (
          <>
            <span className="spinner" /> در حال ساختن تصویر…
          </>
        ) : (
          '✦ بساز'
        )}
      </button>

      {error ? <div className="error-card">{error}</div> : null}

      {busy ? <div className="skeleton" /> : null}

      {results.length > 0 ? (
        <div className="gallery">
          {results.map((item, index) => (
            <figure key={`${item.url}-${index}`} className="shot">
              <img src={item.url} alt={item.prompt} loading="lazy" />
              <figcaption>
                <span className="shot-meta">{item.size}</span>
                <a href={item.url} download={`neon-${Date.now()}.png`} className="mini-btn">
                  دانلود
                </a>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : null}
    </section>
  );
}
