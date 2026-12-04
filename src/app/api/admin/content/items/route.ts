import { NextRequest } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { adminContentCreateSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const raw = await req.json();
    const parsed = adminContentCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Проверьте заголовок и описание.', 400, parsed.error.flatten());
    }

    const db = await getDb();
    const existing = await db
      .select()
      .from(schema.siteContent)
      .where(eq(schema.siteContent.section, parsed.data.section))
      .orderBy(asc(schema.siteContent.sortOrder));
    const maxSort = existing.reduce((m, row) => Math.max(m, row.sortOrder), 0);

    const inserted = await db
      .insert(schema.siteContent)
      .values({
        section: parsed.data.section,
        title: parsed.data.title,
        body: parsed.data.body,
        isVisible: parsed.data.isVisible,
        sortOrder: maxSort + 1,
      })
      .returning();

    return ok({ item: inserted[0] }, 201);
  } catch (err) {
    console.error('POST /api/admin/content/items error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось создать пункт.', 500);
  }
}
