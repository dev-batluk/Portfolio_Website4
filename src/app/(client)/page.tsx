import { HeritageSection } from '@/components/home/HeritageSection';
import { ScrollPortal } from '@/components/home/ScrollPortal';
import { SteamWipeCard } from '@/components/home/SteamWipeCard';
import { getPublicBootstrapData } from '@/lib/data-queries';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const data = await getPublicBootstrapData();

  return (
    <div className="relative">
      <ScrollPortal
        brandName={data.settings.brandName}
        city={data.settings.city}
        address={data.settings.address}
        weekdayPrice={data.settings.weekdayHourlyPrice}
      />
      <HeritageSection settings={data.settings} />
      {data.steamPromo && <SteamWipeCard config={data.steamPromo} />}
    </div>
  );
}
