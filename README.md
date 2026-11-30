# نئون AI — دستیار هوش مصنوعی فارسی (چت، عکس، ویدیو)

اپ موبایل‌محور با رابط فارسی و راست‌به‌چپ، به‌صورت **PWA** روی گوشی نصب می‌شود (اندروید و آیفون) و همین کد قابل تبدیل به **APK** است.

## امکانات

- **چت هوش مصنوعی**: گفتگوی چندپیامی با تاریخچه، پیشنهادهای آماده و نشانگر تایپ.
- **ساخت عکس**: پرامپت + سبک (سینمایی، نئون، انیمه، واقع‌گرا، سه‌بعدی…) + نسبت تصویر + دانلود.
- **ساخت ویدیو**: چند فریم تصویری با مدل هوش مصنوعی، سپس حرکت سینمایی و ترکیب با `ffmpeg` به فایل `mp4` قابل دانلود.
- **نصب روی گوشی (PWA)**: منیفست، سرویس‌ورکر، آیکون‌ها و دکمه‌ی «نصب» در هدر.
- **بدون کلید هم سالم است**: تا وقتی `OPENAI_API_KEY` تنظیم نشده، برنامه یک راهنمای شفاف نشان می‌دهد و خطای گنگ تولید نمی‌کند.

## اجرا

```bash
npm install
npm run build      # ساخت کلاینت در dist/
npm start          # سرویس روی 0.0.0.0:3000
```

توسعه‌ی جدا:

```bash
npm run dev        # Vite روی 5173 با پراکسی /api به 3000
```

## متغیرهای محیطی

| متغیر | الزامی | پیش‌فرض | توضیح |
| --- | --- | --- | --- |
| `OPENAI_API_KEY` | بله (برای هوش مصنوعی) | — | کلید سرویس مدل |
| `OPENAI_BASE_URL` | خیر | — | برای پروکسی سازگار با OpenAI |
| `CHAT_MODEL` | خیر | `gpt-4o-mini` | مدل چت |
| `IMAGE_MODEL` | خیر | `gpt-image-1` | مدل تصویر (و فریم‌های ویدیو) |
| `PORT` | خیر | `3000` | پورت سرویس |

## مسیرهای API

- `GET /api/status` → وضعیت و مدل‌ها
- `POST /api/chat` → `{ messages: [{ role, content }] }` → `{ reply }`
- `POST /api/image` → `{ prompt, style, aspect }` → `{ images: [{ url }] }`
- `POST /api/video` → `{ prompt, style, aspect, seconds }` → `{ videoUrl, poster, frames }`

بدون کلید، این مسیرها پاسخ `503` با `error: "missing_api_key"` می‌دهند.

## ساخت فایل APK (نصب واقعی روی اندروید)

ساخت APK در محیط ابری AppJet انجام نمی‌شود (تنها بیلد وب پشتیبانی می‌شود). دو راه:

1. **بدون کد (پیشنهادی)**: سایت برنامه را در مرورگر گوشی باز کنید و «افزودن به صفحه‌ی اصلی» را بزنید؛ مثل یک اپ مستقل با آیکون اجرا می‌شود.
2. **با اندروید استودیو / کپسیتور**:

```bash
npm install @capacitor/core @capacitor/cli
npx cap init appjet --web-dir dist --app-name "Neon AI" --app-id ir.neon.ai
npx cap add android
npm run build && npx cap sync android
npx cap open android   # سپس Build > Build Bundle(s)/APK(s)
```

## تست

```bash
npm run typecheck && npm run build
```

## ساختار

```
server/       Express: چت، تصویر، ویدیو (ffmpeg)
src/          کلاینت React + TypeScript
public/       منیفست PWA، سرویس‌ورکر، آیکون‌ها
data/media/   فایل‌های ساخته‌شده (موقت)
```
