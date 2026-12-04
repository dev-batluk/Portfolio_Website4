import { InfoView } from '@/components/info/InfoView';
import { getPublicBootstrapData } from '@/lib/data-queries';

export const dynamic = 'force-dynamic';

export default async function InfoPage() {
  const data = await getPublicBootstrapData();
  const entryMedia = data.media.filter((m) => m.zone === 'entry');

  return <InfoView settings={data.settings} entryMedia={entryMedia} rules={data.rules} />;
}
