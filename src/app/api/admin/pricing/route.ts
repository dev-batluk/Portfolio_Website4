import { asc } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { getAppSettings } from '@/lib/data-queries';

export const dynamic = 'force-dynamic';

export async function GET() {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const db = await getDb();
    const [settings, overrides, addons] = await Promise.all([
      getAppSettings(),
      db.select().from(schema.priceOverrides).orderBy(asc(schema.priceOverrides.date)),
      db.select().from(schema.addons).orderBy(asc(schema.addons.sortOrder), asc(schema.addons.id)),
    ]);

    return ok({ settings, overrides, addons });
  } catch (err) {
    console.error('GET /api/admin/pricing error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось загрузить настройки тарифов.', 500);
  }
}
