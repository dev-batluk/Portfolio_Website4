'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

interface DarkMapProps {
  lat: number;
  lng: number;
  brandName: string;
  address: string;
}

export function DarkMap({ lat, lng, brandName }: DarkMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [mapFailed, setMapFailed] = useState(false);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    let map: maplibregl.Map | null = null;
    try {
      map = new maplibregl.Map({
        container,
        style: 'https://tiles.openfreemap.org/styles/dark',
        center: [lng, lat - 0.0042],
        zoom: 13.5,
        attributionControl: false,
      });

      map.on('error', () => {
        // Keep topographic backdrop + marker visible without throwing
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

      // Build DOM nodes safely (never interpolate brandName into innerHTML)
      const pinEl = document.createElement('div');
      pinEl.className = 'relative flex items-center justify-center';

      const halo = document.createElement('span');
      halo.style.cssText =
        'position:absolute;width:54px;height:54px;border-radius:9999px;background:radial-gradient(circle, rgba(240,154,78,0.42) 0%, rgba(222,122,53,0) 72%);animation:ping 2.4s cubic-bezier(0,0,0.2,1) infinite;';

      const dot = document.createElement('span');
      dot.style.cssText =
        'position:relative;display:flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:9999px;background:#DE7A35;border:2.5px solid #F7F0E6;box-shadow:0 0 24px rgba(240,154,78,0.9);';

      const label = document.createElement('span');
      label.style.cssText =
        'position:absolute;top:24px;white-space:nowrap;padding:4px 12px;border-radius:9999px;background:rgba(28,20,16,0.92);border:1px solid rgba(247,240,230,0.16);box-shadow:inset 0 1px 0 rgba(247,240,230,0.14);color:#F7F0E6;font-size:11px;font-weight:600;letter-spacing:0.14em;';
      label.textContent = brandName;

      pinEl.append(halo, dot, label);

      new maplibregl.Marker({ element: pinEl, anchor: 'center' })
        .setLngLat([lng, lat])
        .addTo(map);
    } catch {
      queueMicrotask(() => setMapFailed(true));
    }

    return () => {
      map?.remove();
    };
  }, [lat, lng, brandName]);

  if (mapFailed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-dark text-xs text-ink-muted tabular-nums">
        Карта временно недоступна · {lat.toFixed(4)}, {lng.toFixed(4)}
      </div>
    );
  }

  return (
    <div
      className="relative h-full w-full bg-[#150F0B]"
      style={{
        backgroundImage: `
          radial-gradient(circle at 50% 44%, rgba(222, 122, 53, 0.08) 0%, transparent 55%),
          linear-gradient(rgba(247, 240, 230, 0.03) 1px, transparent 1px),
          linear-gradient(90deg, rgba(247, 240, 230, 0.03) 1px, transparent 1px)
        `,
        backgroundSize: '100% 100%, 44px 44px, 44px 44px',
      }}
    >
      <div
        ref={mapContainerRef}
        className="relative z-10 h-full w-full"
        aria-label="Карта проезда к бане СМОЛА"
      />
      {/* Soft warm espresso vignette blending map seamlessly into card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 shadow-[inset_0_0_54px_18px_rgba(18,13,10,0.78)]"
      />
    </div>
  );
}
