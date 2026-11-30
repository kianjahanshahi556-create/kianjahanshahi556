import { useEffect, useRef, useState } from 'react';
import { ApiError, sendChat, type ChatMessage, type Status } from '../api';

type Msg = ChatMessage & { id: string };

const CHIPS = [
  'یک ایده ویدیوی تبلیغاتی ۱۰ ثانیه‌ای برای یک کافه بده',
  'یک پرامپت عکس سایبرپانک با نور نئون بنویس',
  'کد تایپ‌اسکریپت شمارش معکوس بنویس',
];

let counter = 0;
const nextId = () => `m${++counter}`;

export default function ChatPanel({ models }: { models?: Status['models'] }) {
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: 'hello',
      role: 'assistant',
      content:
        'سلام! من نئون هستم ✦ هر چی می‌خوای بپرس — از ایده و کد تا متن و پرامپت. برای ساخت عکس و ویدیو هم از تب‌های پایین استفاده کن.',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, busy]);

  async function submit(text: string) {
    const prompt = text.trim();
    if (!prompt || busy) return;

    const userMsg: Msg = { id: nextId(), role: 'user', content: prompt };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput('');
    setError(null);
    setBusy(true);

    try {
      const data = await sendChat(
        history.filter((m) => m.id !== 'hello').map(({ role, content }) => ({ role, content })),
      );
      setMessages((prev) => [...prev, { id: nextId(), role: 'assistant', content: data.reply }]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'خطای نامشخص رخ داد.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel chat-panel">
      <div className="panel-head">
        <h1>گفتگو با نئون</h1>
        <span className="chip-soft">{models?.chat ?? 'AI'}</span>
      </div>

      <div className="messages" ref={scroller}>
        {messages.map((msg) => (
          <div key={msg.id} className={`bubble ${msg.role === 'user' ? 'user' : 'bot'}`}>
            {msg.role === 'assistant' ? <span className="bubble-avatar">✦</span> : null}
            <p>{msg.content}</p>
          </div>
        ))}

        {busy ? (
          <div className="bubble bot">
            <span className="bubble-avatar">✦</span>
            <p className="typing">
              <i />
              <i />
              <i />
            </p>
          </div>
        ) : null}

        {error ? <div className="error-card">{error}</div> : null}
      </div>

      {messages.length <= 2 ? (
        <div className="chips">
          {CHIPS.map((chip) => (
            <button key={chip} type="button" className="chip" onClick={() => submit(chip)}>
              {chip}
            </button>
          ))}
        </div>
      ) : null}

      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault();
          submit(input);
        }}
      >
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit(input);
            }
          }}
          rows={1}
          placeholder="پیامت را بنویس…"
          aria-label="متن پیام"
        />
        <button type="submit" className="send-btn" disabled={busy || input.trim().length === 0} aria-label="ارسال">
          {busy ? <span className="spinner" /> : '↑'}
        </button>
      </form>
    </section>
  );
}
