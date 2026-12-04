import { SpaceGallery } from '@/components/space/SpaceGallery';
import { getPublicBootstrapData } from '@/lib/data-queries';

export const dynamic = 'force-dynamic';

export default async function SpacePage() {
  const data = await getPublicBootstrapData();
  return <SpaceGallery media={data.media} included={data.included} />;
}
