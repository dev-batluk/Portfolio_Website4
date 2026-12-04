import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { schema, withDateLock } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { getAppSettings } from '@/lib/data-queries';
import { adminBlockCreateSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const raw = await req.json();
    const parsed = adminBlockCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Проверьте поля блокировки.', 400, parsed.error.flatten());
    }

    const { date, startMinute, durationHours, reason } = parsed.data;
    const settings = await getAppSettings();
    const endMinute = startMinute + durationHours * 60;

    if (startMinute < settings.workStartHour * 60 || endMinute > settings.workEndHour * 60) {
      return fail('OUT_OF_HOURS', 'Интервал выходит за рабочие часы.', 400);
    }

    const outcome = await withDateLock(date, async (tx) => {
      const bookings = await tx.select().from(schema.bookings).where(eq(schema.bookings.date, date));
      const activeBookings = bookings.filter(
        (b) => b.status === 'pending' || b.status === 'confirmed'
      );

      for (const b of activeBookings) {
        if (startMinute < b.endMinute && b.startMinute < endMinute) {
          return {
            conflict: true as const,
            message: 'На эти часы уже есть активная бронь. Сначала перенесите или отмените её.',
          };
        }
      }

      const inserted = await tx
        .insert(schema.blockedSlots)
        .values({ date, startMinute, endMinute, reason })
        .returning();

      return { conflict: false as const, block: inserted[0]! };
    });

    if (outcome.conflict) {
      return fail('BLOCK_CONFLICT', outcome.message, 409);
    }

    return ok({ block: outcome.block }, 201);
  } catch (err) {
    console.error('POST /api/admin/blocks error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось заблокировать часы.', 500);
  }
}
