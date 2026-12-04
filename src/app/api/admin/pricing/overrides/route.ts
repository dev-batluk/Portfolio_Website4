import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { adminPriceOverrideSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const raw = await req.json();
    const parsed = adminPriceOverrideSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Проверьте дату и цену.', 400, parsed.error.flatten());
    }

    const db = await getDb();
    const existing = await db
      .select()
      .from(schema.priceOverrides)
      .where(eq(schema.priceOverrides.date, parsed.data.date))
      .limit(1);

    if (existing[0]) {
      const updated = await db
        .update(schema.priceOverrides)
        .set({ hourlyPrice: parsed.data.hourlyPrice, label: parsed.data.label })
        .where(eq(schema.priceOverrides.id, existing[0].id))
        .returning();
      return ok({ override: updated[0] });
    }

    const inserted = await db.insert(schema.priceOverrides).values(parsed.data).returning();
    return ok({ override: inserted[0] }, 201);
  } catch (err) {
    console.error('POST /api/admin/pricing/overrides error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось сохранить особый тариф.', 500);
  }
}
