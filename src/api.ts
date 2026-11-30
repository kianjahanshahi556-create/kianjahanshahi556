export type Status = {
  ok: boolean;
  configured: boolean;
  models: { chat: string; image: string; video: string };
  features: { chat: boolean; image: boolean; video: boolean };
};

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export type ImageResult = { url: string; prompt: string; size: string };

export type VideoResult = {
  videoUrl: string;
  poster: string;
  frames: string[];
  seconds: number;
  bytes: number;
  model: string;
  note: string;
};

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
  } catch {
    throw new ApiError('اتصال به سرور برقرار نشد. اینترنت خود را بررسی کنید.', 'network', 0);
  }

  const raw = await response.text();
  let data: unknown = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const body = (data ?? {}) as { message?: string; error?: string };
    throw new ApiError(
      body.message || 'درخواست انجام نشد. دوباره تلاش کنید.',
      body.error || 'request_failed',
      response.status,
    );
  }

  return data as T;
}

export function getStatus() {
  return request<Status>('/api/status');
}

export function sendChat(messages: ChatMessage[]) {
  return request<{ reply: string; model: string }>('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ messages }),
  });
}

export function generateImage(input: { prompt: string; style: string; aspect: string }) {
  return request<{ images: ImageResult[]; model: string }>('/api/image', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function generateVideo(input: {
  prompt: string;
  style: string;
  aspect: string;
  seconds: number;
}) {
  return request<VideoResult>('/api/video', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
