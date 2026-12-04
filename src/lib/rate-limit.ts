import { NextResponse, type NextRequest } from 'next/server';

interface Bucket {
  timestamps: number[];
}

const globalForRateLimit = globalThis as unknown as {
  __smolaRateLimit?: Map<string, Bucket>;
};

const MAX_BUCKETS = 2000;

function getStore(): Map<string, Bucket> {
  if (!globalForRateLimit.__smolaRateLimit) {
    globalForRateLimit.__smolaRateLimit = new Map<string, Bucket>();
  }
  return globalForRateLimit.__smolaRateLimit;
}

export function getClientIp(req: NextRequest): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'local';
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const store = getStore();
  const now = Date.now();
  const cutoff = now - windowMs;

  if (store.size > MAX_BUCKETS) {
    for (const [k, b] of store.entries()) {
      const fresh = b.timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) store.delete(k);
    }
  }

  const bucket = store.get(key) ?? { timestamps: [] };
  const active = bucket.timestamps.filter((t) => t > cutoff);

  if (active.length >= maxRequests) {
    const oldest = active[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    bucket.timestamps = active;
    store.set(key, bucket);
    return { allowed: false, retryAfterSec };
  }

  active.push(now);
  bucket.timestamps = active;
  store.set(key, bucket);
  return { allowed: true, retryAfterSec: 0 };
}

export function rateLimitResponse(retryAfterSec: number) {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Слишком много запросов. Повторите чуть позже.',
      },
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfterSec),
      },
    }
  );
}
