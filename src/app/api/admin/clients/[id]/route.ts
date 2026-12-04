import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { adminClientPatchSchema } from '@/lib/validators';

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
      return fail('INVALID_ID', 'Некорректный ID клиента.', 400);
    }

    const raw = await req.json();
    const parsed = adminClientPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return fail('VALIDATION_ERROR', 'Некорректные данные клиента.', 400);
    }

    const db = await getDb();
    const updated = await db
      .update(schema.clients)
      .set({
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.clients.id, id))
      .returning();

    if (!updated[0]) {
      return fail('NOT_FOUND', 'Клиент не найден.', 404);
    }

    return ok({ client: updated[0] });
  } catch (err) {
    console.error('PATCH /api/admin/clients/[id] error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось обновить карточку клиента.', 500);
  }
}
