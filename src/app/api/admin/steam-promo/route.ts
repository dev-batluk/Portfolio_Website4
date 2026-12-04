import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { getSteamPromoConfig } from '@/lib/data-queries';
import { adminSteamPromoPatchSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const raw = await req.json();
    const parsed = adminSteamPromoPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Проверьте поля промо-блока.', 400, parsed.error.flatten());
    }

    const current = await getSteamPromoConfig();
    const db = await getDb();

    const updated = await db
      .update(schema.steamPromoConfig)
      .set({
        ...parsed.data,
        ...(parsed.data.promoCode ? { promoCode: parsed.data.promoCode.toUpperCase() } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.steamPromoConfig.id, current.id))
      .returning();

    return ok({ steamPromo: updated[0] });
  } catch (err) {
    console.error('PATCH /api/admin/steam-promo error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось сохранить настройки запотевшего стекла.', 500);
  }
}
