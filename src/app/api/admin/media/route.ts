import { NextRequest } from 'next/server';
import { asc } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { fail, ok, requireAdminOrFail } from '@/lib/api-response';
import { processAndStoreImage } from '@/lib/storage';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const guard = await requireAdminOrFail();
  if ('response' in guard) return guard.response;

  try {
    const contentType = req.headers.get('content-type') ?? '';
    let zone: 'steam' | 'chan' | 'lounge' | 'territory' | 'entry' = 'steam';
    let title = '';
    let caption = '';
    let aspectRatio: 'arch' | 'portrait' | 'landscape' = 'landscape';
    let imageUrl = '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const file = formData.get('file');
      const urlInput = String(formData.get('imageUrl') ?? '').trim();
      zone = (String(formData.get('zone') ?? 'steam') as typeof zone) || 'steam';
      title = String(formData.get('title') ?? '').trim();
      caption = String(formData.get('caption') ?? '').trim();
      aspectRatio = (String(formData.get('aspectRatio') ?? 'landscape') as typeof aspectRatio) || 'landscape';

      if (file instanceof File && file.size > 0) {
        imageUrl = await processAndStoreImage(file, 'gallery');
      } else if (urlInput) {
        imageUrl = urlInput;
      }
    } else {
      const body = (await req.json()) as {
        zone?: typeof zone;
        title?: string;
        caption?: string;
        aspectRatio?: typeof aspectRatio;
        imageUrl?: string;
      };
      zone = body.zone ?? 'steam';
      title = (body.title ?? '').trim();
      caption = (body.caption ?? '').trim();
      aspectRatio = body.aspectRatio ?? 'landscape';
      imageUrl = (body.imageUrl ?? '').trim();
    }

    if (!imageUrl || !title) {
      return fail('VALIDATION_ERROR', 'Укажите название и выберите изображение.', 400);
    }

    const db = await getDb();
    const existing = await db.select().from(schema.mediaItems).orderBy(asc(schema.mediaItems.sortOrder));
    const maxSort = existing.reduce((m, row) => Math.max(m, row.sortOrder), 0);

    const inserted = await db
      .insert(schema.mediaItems)
      .values({
        zone,
        title,
        caption,
        imageUrl,
        aspectRatio,
        sortOrder: maxSort + 1,
        isVisible: true,
      })
      .returning();

    return ok({ media: inserted[0] }, 201);
  } catch (err) {
    console.error('POST /api/admin/media error:', err);
    return fail(
      'MEDIA_ERROR',
      err instanceof Error ? err.message : 'Не удалось загрузить фотографию.',
      400
    );
  }
}
