import { asc } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { getAppSettings, getSteamPromoConfig } from '@/lib/data-queries';

export const dynamic = 'force-dynamic';

export async function GET() {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const db = await getDb();
    const [settings, steamPromo, media, items] = await Promise.all([
      getAppSettings(),
      getSteamPromoConfig(),
      db
        .select()
        .from(schema.mediaItems)
        .orderBy(asc(schema.mediaItems.sortOrder), asc(schema.mediaItems.id)),
      db
        .select()
        .from(schema.siteContent)
        .orderBy(asc(schema.siteContent.sortOrder), asc(schema.siteContent.id)),
    ]);

    return ok({
      settings,
      steamPromo,
      media,
      included: items.filter((i) => i.section === 'included'),
      rules: items.filter((i) => i.section === 'rules'),
    });
  } catch (err) {
    console.error('GET /api/admin/content error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось загрузить контент.', 500);
  }
}
