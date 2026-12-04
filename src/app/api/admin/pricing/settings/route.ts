import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { getAppSettings } from '@/lib/data-queries';
import { adminSettingsPatchSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const raw = await req.json();
    const parsed = adminSettingsPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Проверьте корректность настроек.', 400, parsed.error.flatten());
    }

    const current = await getAppSettings();
    const nextStart = parsed.data.workStartHour ?? current.workStartHour;
    const nextEnd = parsed.data.workEndHour ?? current.workEndHour;
    if (nextEnd <= nextStart + 1) {
      return fail('INVALID_HOURS', 'Время закрытия должно быть позже открытия минимум на 2 часа.', 400);
    }

    const nextBaseGuests = parsed.data.baseGuestLimit ?? current.baseGuestLimit;
    const nextMaxGuests = parsed.data.maxGuests ?? current.maxGuests;
    if (nextMaxGuests < nextBaseGuests) {
      return fail('INVALID_GUESTS', 'Максимум гостей не может быть меньше базового лимита.', 400);
    }

    const db = await getDb();
    const updated = await db
      .update(schema.settings)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(schema.settings.id, current.id))
      .returning();

    return ok({ settings: updated[0] });
  } catch (err) {
    console.error('PATCH /api/admin/pricing/settings error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось сохранить настройки.', 500);
  }
}
