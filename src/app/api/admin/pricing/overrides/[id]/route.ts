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

  const id = Number((await context.params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return fail('INVALID_ID', 'Некорректный ID.', 400);
  }

  const db = await getDb();
  await db.delete(schema.priceOverrides).where(eq(schema.priceOverrides.id, id));
  return ok({ deleted: true });
}
