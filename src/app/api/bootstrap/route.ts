import { fail, ok } from '@/lib/api-response';
import { getPublicBootstrapData } from '@/lib/data-queries';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await getPublicBootstrapData();
    return ok(data);
  } catch (err) {
    console.error('GET /api/bootstrap error:', err);
    return fail('INTERNAL_ERROR', 'Не удалось загрузить данные.', 500);
  }
}
