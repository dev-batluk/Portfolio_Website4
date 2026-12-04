import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { asc } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { adminAddonCreateSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const raw = await req.json();
    const parsed = adminAddonCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Проверьте данные услуги.', 400, parsed.error.flatten());
    }

    const db = await getDb();
    const all = await db.select().from(schema.addons).orderBy(asc(schema.addons.sortOrder));
    const maxSort = all.reduce((m, a) => Math.max(m, a.sortOrder), 0);
    const slug = `addon-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`;

    const inserted = await db
      .insert(schema.addons)
      .values({
        slug,
        title: parsed.data.title,
        description: parsed.data.description,
        price: parsed.data.price,
        pricingType: parsed.data.pricingType,
        imageUrl: parsed.data.imageUrl,
        isActive: parsed.data.isActive,
        sortOrder: maxSort + 1,
      })
      .returning();

    return ok({ addon: inserted[0] }, 201);
  } catch (err) {
    console.error('POST /api/admin/pricing/addons error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось добавить услугу.', 500);
  }
}
