import React from 'react';
import { AmbientProvider } from '@/components/shell/AmbientContext';
import { ClientFooter } from '@/components/shell/ClientFooter';
import { FloatingDock } from '@/components/shell/FloatingDock';
import { TopBar } from '@/components/shell/TopBar';
import { getPublicBootstrapData } from '@/lib/data-queries';

export const dynamic = 'force-dynamic';

export default async function ClientLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const bootstrap = await getPublicBootstrapData();

  return (
    <AmbientProvider initialNearestSlot={bootstrap.nearestFreeSlot}>
      <TopBar />
      <main className="relative min-h-dvh">{children}</main>
      <ClientFooter settings={bootstrap.settings} />
      <FloatingDock />
    </AmbientProvider>
  );
}
