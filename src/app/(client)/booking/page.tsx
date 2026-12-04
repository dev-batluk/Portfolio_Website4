import { Suspense } from 'react';
import { BookingFlow } from '@/components/booking/BookingFlow';
import { getPublicBootstrapData } from '@/lib/data-queries';

export const dynamic = 'force-dynamic';

export default async function BookingPage() {
  const data = await getPublicBootstrapData();

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 pt-28 pb-32 font-mono text-xs text-ink-muted">
          Загрузка расписания...
        </div>
      }
    >
      <BookingFlow
        settings={data.settings}
        addons={data.addons}
        steamPromo={data.steamPromo}
      />
    </Suspense>
  );
}
