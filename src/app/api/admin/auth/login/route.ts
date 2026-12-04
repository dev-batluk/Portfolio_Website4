import { NextRequest, NextResponse } from 'next/server';
import { fail } from '@/lib/api-response';
import {
  createAdminToken,
  getSessionCookieOptions,
  verifyAdminCredentials,
} from '@/lib/auth';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { adminLoginSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`login:${ip}`, 10, 10 * 60 * 1000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

    const raw = await req.json();
    const parsed = adminLoginSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Укажите корректный email и пароль.', 400);
    }

    const { email, password } = parsed.data;
    if (!verifyAdminCredentials(email, password)) {
      return fail('INVALID_CREDENTIALS', 'Неверный логин или пароль.', 401);
    }

    const token = await createAdminToken(email.trim().toLowerCase());
    const cookieOpts = getSessionCookieOptions();

    const response = NextResponse.json(
      { success: true, data: { email: email.trim().toLowerCase() } },
      { status: 200 }
    );
    response.cookies.set(cookieOpts.name, token, cookieOpts);
    return response;
  } catch (err) {
    console.error('POST /api/admin/auth/login error:', err);
    return fail('INTERNAL_ERROR', 'Ошибка авторизации.', 500);
  }
}
