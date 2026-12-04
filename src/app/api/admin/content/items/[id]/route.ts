import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { adminContentPatchSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const id = Number((await context.params).id);
    if (!Number.isInteger(id) || id <= 0) {
      return fail('INVALID_ID', 'Некорректный ID.', 400);
    }

    const raw = await req.json();
    const parsed = adminContentPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Проверьте данные пункта.', 400, parsed.error.flatten());
    }

    const db = await getDb();
    const updated = await db
      .update(schema.siteContent)
      .set(parsed.data)
      .where(eq(schema.siteContent.id, id))
      .returning();

    if (!updated[0]) {
      return fail('NOT_FOUND', 'Пункт не найден.', 404);
    }
    return ok({ item: updated[0] });
  } catch (err) {
    console.error('PATCH /api/admin/content/items/[id] error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось обновить пункт.', 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return fail('INVALID_ID', 'Некорректный ID.', 400);
  }

  const db = await getDb();
  await db.delete(schema.siteContent).where(eq(schema.siteContent.id, id));
  return ok({ deleted: true });
}
