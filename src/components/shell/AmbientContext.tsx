'use client';

import React, { createContext, useContext, useState } from 'react';
import type { NearestFreeSlot } from '@/lib/slots';

interface AmbientContextValue {
  nearestSlot: NearestFreeSlot | null;
  setNearestSlot: (slot: NearestFreeSlot | null) => void;
}

const AmbientContext = createContext<AmbientContextValue | null>(null);

export function AmbientProvider({
  initialNearestSlot,
  children,
}: {
  initialNearestSlot: NearestFreeSlot | null;
  children: React.ReactNode;
}) {
  const [nearestSlot, setNearestSlot] = useState<NearestFreeSlot | null>(initialNearestSlot);

  return (
    <AmbientContext.Provider value={{ nearestSlot, setNearestSlot }}>
      <div className="relative min-h-dvh bg-obsidian text-ink">{children}</div>
    </AmbientContext.Provider>
  );
}

export function useAmbient() {
  const ctx = useContext(AmbientContext);
  if (!ctx) {
    throw new Error('useAmbient must be used within AmbientProvider');
  }
  return ctx;
}
