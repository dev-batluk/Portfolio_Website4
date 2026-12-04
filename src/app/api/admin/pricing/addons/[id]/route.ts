import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { adminAddonPatchSchema } from '@/lib/validators';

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
      return fail('INVALID_ID', 'Некорректный ID услуги.', 400);
    }

    const raw = await req.json();
    const parsed = adminAddonPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Некорректные поля услуги.', 400, parsed.error.flatten());
    }

    const db = await getDb();
    const updated = await db
      .update(schema.addons)
      .set(parsed.data)
      .where(eq(schema.addons.id, id))
      .returning();

    if (!updated[0]) {
      return fail('NOT_FOUND', 'Услуга не найдена.', 404);
    }
    return ok({ addon: updated[0] });
  } catch (err) {
    console.error('PATCH /api/admin/pricing/addons/[id] error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось обновить услугу.', 500);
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
    return fail('INVALID_ID', 'Некорректный ID услуги.', 400);
  }

  const db = await getDb();
  await db.delete(schema.addons).where(eq(schema.addons.id, id));
  return ok({ deleted: true });
}
