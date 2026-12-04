'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarDays,
  ExternalLink,
  Flame,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  LogOut,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/admin', label: 'Дашборд', mobileLabel: 'Обзор', icon: LayoutDashboard },
  { href: '/admin/bookings', label: 'Заявки', mobileLabel: 'Заявки', icon: Inbox },
  { href: '/admin/schedule', label: 'Шахматка', mobileLabel: 'График', icon: CalendarDays },
  { href: '/admin/clients', label: 'Клиенты', mobileLabel: 'Гости', icon: Users },
  { href: '/admin/pricing', label: 'Цены', mobileLabel: 'Цены', icon: SlidersHorizontal },
  { href: '/admin/content', label: 'Контент', mobileLabel: 'Медиа', icon: ImageIcon },
] as const;

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Browser autoplay blocked or unsupported
  }
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === '/admin/login';

  const [pendingCount, setPendingCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [newAlert, setNewAlert] = useState<string | null>(null);
  const prevLatestRef = useRef<string | null>(null);
  const initializedRef = useRef(false);

  const pollPending = useCallback(async () => {
    if (isLoginPage) return;
    try {
      const res = await fetch('/api/admin/bookings?status=pending', { cache: 'no-store' });
      if (res.status === 401) return;
      const json = (await res.json()) as {
        success: boolean;
        data?: { pendingCount: number; latestPendingAt: string | null };
      };
      if (!json.success || !json.data) return;

      setPendingCount(json.data.pendingCount);
      const latest = json.data.latestPendingAt;

      if (initializedRef.current && latest && latest !== prevLatestRef.current) {
        setNewAlert('Поступила новая заявка на бронь!');
        if (soundEnabled) playGentleChime();
        setTimeout(() => setNewAlert(null), 5000);
      }
      prevLatestRef.current = latest;
      initializedRef.current = true;
    } catch {
      // Ignore transient network errors
    }
  }, [isLoginPage, soundEnabled]);

  useEffect(() => {
    if (isLoginPage) return;
    const initial = setTimeout(() => {
      void pollPending();
    }, 0);
    const timer = setInterval(pollPending, 10000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [isLoginPage, pollPending]);

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    router.replace('/admin/login');
    router.refresh();
  };

  if (isLoginPage) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-dvh bg-obsidian text-ink lg:flex">
      {/* Desktop Frosted Espresso Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-ink/10 lg:bg-[#18110D]/88 lg:p-5 lg:backdrop-blur-2xl">
        <div className="space-y-8">
          <div className="flex items-center gap-3 px-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-[14px] border border-amber/35 bg-amber/15 text-amber-bright shadow-[inset_0_1px_0_rgba(247,240,230,0.16)]">
              <Flame className="h-5 w-5" strokeWidth={1.6} />
            </span>
            <div>
              <p className="font-display text-sm font-bold tracking-widest uppercase">СМОЛА</p>
              <p className="text-[11px] text-ink-muted">Панель усадьбы</p>
            </div>
          </div>

          <nav className="space-y-1.5" aria-label="Разделы CRM">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex min-h-[46px] items-center justify-between rounded-[14px] px-3.5 py-2.5 text-sm font-medium transition ${
                    active ? 'text-amber-bright' : 'text-ink-muted hover:bg-ink/[0.04] hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-sidebar-active"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-[14px] border border-amber/30 bg-amber/15 shadow-[inset_0_1px_0_rgba(247,240,230,0.12)]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-3">
                    <Icon className="h-4 w-4" strokeWidth={1.7} />
                    {item.label}
                  </span>
                  {item.href === '/admin/bookings' && pendingCount > 0 && (
                    <span className="relative z-10 rounded-full bg-amber px-2 py-0.5 text-[11px] font-bold text-obsidian tabular-nums">
                      {pendingCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1.5 border-t border-ink/10 pt-4">
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="flex min-h-[42px] w-full items-center gap-3 rounded-[14px] px-3 text-xs text-ink-muted transition hover:bg-ink/[0.05] hover:text-ink"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-amber-bright" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
            <span>{soundEnabled ? 'Звук уведомлений вкл.' : 'Звук выкл.'}</span>
          </button>

          <Link
            href="/"
            target="_blank"
            className="flex min-h-[42px] w-full items-center gap-3 rounded-[14px] px-3 text-xs text-ink-muted transition hover:bg-ink/[0.05] hover:text-ink"
          >
            <ExternalLink className="h-4 w-4" />
            <span>Открыть сайт</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[42px] w-full items-center gap-3 rounded-[14px] px-3 text-xs text-terracotta transition hover:bg-terracotta/12"
          >
            <LogOut className="h-4 w-4" />
            <span>Выйти</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-ink/10 bg-[#18110D]/88 px-4 py-3 backdrop-blur-2xl lg:hidden">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-amber/30 bg-amber/15 text-amber-bright">
            <Flame className="h-4 w-4" />
          </span>
          <span className="font-display text-xs font-bold tracking-widest uppercase">СМОЛА</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label="Переключить звук уведомлений"
            className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-ink-muted"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-amber-bright" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Выйти из админки"
            className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-terracotta"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-w-0 flex-1 px-4 pt-5 pb-28 sm:px-8 sm:pt-8 lg:pb-12">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {/* Live New Booking Toast */}
      <AnimatePresence>
        {newAlert && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="liquid-glass fixed top-16 right-4 z-50 flex items-center gap-3 rounded-[16px] border-amber/40 px-4 py-3 text-xs text-ink sm:top-5 sm:right-6"
          >
            <Bell className="h-4 w-4 animate-bounce text-amber-bright" />
            <span>{newAlert}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile 6-Tab Bottom Navigation */}
      <nav
        aria-label="Навигация CRM"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-[#18110D]/92 px-1 py-1.5 backdrop-blur-2xl lg:hidden"
        style={{ paddingBottom: 'max(0.45rem, env(safe-area-inset-bottom))' }}
      >
        <div className="grid grid-cols-6 gap-0.5">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-0.5 text-[9.5px] font-medium transition ${
                  active ? 'text-amber-bright' : 'text-ink-muted'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-bottom-active"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    className="absolute inset-0 rounded-[12px] border border-amber/25 bg-amber/15"
                  />
                )}
                <span className="relative z-10">
                  <Icon className="h-4 w-4" strokeWidth={1.7} />
                  {item.href === '/admin/bookings' && pendingCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber px-1 text-[9px] font-bold text-obsidian tabular-nums">
                      {pendingCount}
                    </span>
                  )}
                </span>
                <span className="relative z-10 truncate">{item.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
