import { NextRequest } from 'next/server';
import { fail, ok } from '@/lib/api-response';
import { getSteamPromoConfig } from '@/lib/data-queries';
import { todayIso } from '@/lib/dates';
import { checkRateLimit, getClientIp, rateLimitResponse } from '@/lib/rate-limit';
import { isPromoApplicable } from '@/lib/slots';
import { promoValidateSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`promo:${ip}`, 20, 5 * 60 * 1000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

    const raw = await req.json();
    const parsed = promoValidateSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Введите корректный промокод.', 400);
    }

    const promo = await getSteamPromoConfig();
    if (!isPromoApplicable(promo, parsed.data.code, todayIso())) {
      return fail('INVALID_PROMO', 'Промокод не найден или срок его действия истёк.', 404);
    }

    return ok({
      promoCode: promo.promoCode.trim().toUpperCase(),
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      headline: promo.headline,
    });
  } catch (err) {
    console.error('POST /api/promo/validate error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось проверить промокод.', 500);
  }
}
