import { ok, requireAdminOrFail } from '@/lib/api-response';

export const dynamic = 'force-dynamic';

export async function GET() {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;
  return ok({ email: guard.session.email });
}
