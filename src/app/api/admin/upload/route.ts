import { NextRequest } from 'next/server';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { processAndStoreImage } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') ?? 'media').replace(/[^a-z0-9_-]/gi, '') || 'media';

    if (!(file instanceof File) || file.size === 0) {
      return fail('NO_FILE', 'Выберите файл изображения.', 400);
    }

    const url = await processAndStoreImage(file, folder);
    return ok({ url }, 201);
  } catch (err) {
    console.error('POST /api/admin/upload error:', err);
    return fail(
      'UPLOAD_ERROR',
      err instanceof Error ? err.message : 'Не удалось загрузить файл.',
      400
    );
  }
}
