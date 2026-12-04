import { NextRequest } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const id = Number((await context.params).id);
    if (!Number.isInteger(id) || id <= 0) {
      return fail('INVALID_ID', 'Некорректный ID блокировки.', 400);
    }
    const db = await getDb();
    await db.delete(schema.blockedSlots).where(eq(schema.blockedSlots.id, id));
    return ok({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/admin/blocks/[id] error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось снять блокировку.', 500);
  }
}
