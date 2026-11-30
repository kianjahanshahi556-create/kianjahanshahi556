import { useEffect, useState, type ReactNode } from 'react';
import { getStatus, type Status } from './api';
import ChatPanel from './components/ChatPanel';
import ImagePanel from './components/ImagePanel';
import VideoPanel from './components/VideoPanel';

type Tab = 'chat' | 'image' | 'video';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice?: Promise<{ outcome: string }>;
};

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  {
    id: 'chat',
    label: 'چت',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M21 12a8 8 0 0 1-8 8H8l-4 3v-5.5A8 8 0 0 1 13 4a8 8 0 0 1 8 8Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: 'image',
    label: 'عکس',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="4" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="9" cy="10" r="1.8" fill="currentColor" />
        <path d="m4 18 5-5 4 4 3-2.5 4 3.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'video',
    label: 'ویدیو',
    icon: (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="13" height="14" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.7" />
        <path d="m17 11 4-2.5v7L17 13" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('chat');
  const [status, setStatus] = useState<Status | null>(null);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [showSetup, setShowSetup] = useState(true);

  useEffect(() => {
    getStatus()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const needsKey = status ? !status.configured : false;

  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <span>✦</span>
          </span>
          <span className="brand-text">
            <strong>نئون AI</strong>
            <small>چت، عکس و ویدیو با هوش مصنوعی</small>
          </span>
        </div>
        <div className="header-actions">
          {installPrompt ? (
            <button type="button" className="ghost-btn" onClick={install}>
              نصب
            </button>
          ) : null}
          <span className={`status-pill ${needsKey ? 'warn' : status ? 'ok' : ''}`}>
            <i />
            {status === null ? 'در حال اتصال' : needsKey ? 'کلید لازم است' : 'آماده'}
          </span>
        </div>
      </header>

      <main className="app-main">
        {needsKey && showSetup ? (
          <section className="setup-card">
            <button type="button" className="setup-close" onClick={() => setShowSetup(false)} aria-label="بستن">
              ×
            </button>
            <h2>فقط یک قدم تا فعال شدن هوش مصنوعی</h2>
            <p>
              برای اینکه چت، ساخت عکس و ساخت ویدیو کار کنند، کلید سرویس هوش مصنوعی را اضافه کن:
              <b> Settings → Environment variables</b> و متغیر <code>OPENAI_API_KEY</code>.
            </p>
            <p className="setup-note">بعد از ذخیرهی کلید، اپ را یک‌بار ببند و باز کن.</p>
          </section>
        ) : null}

        {tab === 'chat' ? <ChatPanel models={status?.models} /> : null}
        {tab === 'image' ? <ImagePanel /> : null}
        {tab === 'video' ? <VideoPanel /> : null}
      </main>

      <nav className="tabbar" aria-label="بخش‌ها">
        <div className="tabbar-inner">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`tab ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
              aria-current={tab === item.id ? 'page' : undefined}
            >
              <span className="tab-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
