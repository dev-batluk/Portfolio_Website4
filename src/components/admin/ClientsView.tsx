'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Phone, Search, X } from 'lucide-react';
import type { BookingRow } from '@/db/schema';
import { formatDateRu, minutesToTime } from '@/lib/dates';
import { formatRub } from '@/lib/format';

interface ClientCRMItem {
  id: number;
  name: string;
  phone: string;
  phoneDisplay: string;
  notes: string;
  visitsCount: number;
  totalBookingsCount: number;
  totalSpent: number;
  avgCheck: number;
  lastVisitDate: string | null;
  bookings: BookingRow[];
}

interface ClientsResponse {
  clients: ClientCRMItem[];
}

export function ClientsView() {
  const [query, setQuery] = useState('');
  const [clients, setClients] = useState<ClientCRMItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeClient, setActiveClient] = useState<ClientCRMItem | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/clients?period=all&q=${encodeURIComponent(query)}`,
        { cache: 'no-store' }
      );
      const json = (await res.json()) as { success: boolean; data?: ClientsResponse };
      if (json.success && json.data) {
        setClients(json.data.clients);
      }
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const t = setTimeout(loadClients, 180);
    return () => clearTimeout(t);
  }, [loadClients]);

  const openClient = (c: ClientCRMItem) => {
    setActiveClient(c);
    setNotesDraft(c.notes);
  };

  const saveNotes = async () => {
    if (!activeClient) return;
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/admin/clients/${activeClient.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: notesDraft }),
      });
      if (res.ok) {
        setActiveClient({ ...activeClient, notes: notesDraft });
        await loadClients();
      }
    } finally {
      setSavingNotes(false);
    }
  };

  const repeatCount = clients.filter((c) => c.visitsCount >= 2).length;
  const totalLtv = clients.reduce((sum, c) => sum + c.totalSpent, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-sculpt text-3xl text-ink sm:text-4xl">База гостей</h1>

        <div className="cedar-inset flex flex-wrap items-center gap-4 px-4 py-2 text-xs tabular-nums">
          <span className="text-ink-muted">
            Гостей: <strong className="text-ink">{clients.length}</strong>
          </span>
          <span className="text-ink-muted">
            Постоянных (2+): <strong className="text-ink">{repeatCount}</strong>
          </span>
          <span className="text-ink-muted">
            Суммарный LTV: <strong className="text-amber-bright">{formatRub(totalLtv)}</strong>
          </span>
        </div>
      </div>

      {/* Search + Client List */}
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-ink-dim" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск гостя по имени или телефону..."
            className="min-h-[48px] w-full rounded-full border border-ink/15 bg-slate-dark/80 pr-4 pl-11 text-sm text-ink placeholder:text-ink-dim focus:border-amber focus:outline-none focus:ring-2 focus:ring-amber/20"
          />
        </div>

        {loading && clients.length === 0 ? (
          <div className="h-48 animate-pulse rounded-[22px] bg-slate-dark" />
        ) : clients.length === 0 ? (
          <div className="cedar-panel rounded-[22px] p-10 text-center text-sm text-ink-muted">
            По вашему запросу гостей не найдено.
          </div>
        ) : (
          <div className="cedar-panel divide-y divide-ink/10 overflow-hidden rounded-[22px]">
            {clients.map((client) => (
              <button
                key={client.id}
                type="button"
                onClick={() => openClient(client)}
                className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition hover:bg-ink/[0.04] sm:px-6"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-ink">{client.name}</p>
                    {client.visitsCount >= 2 && (
                      <span className="rounded-full border border-amber/30 bg-amber/12 px-2 py-0.5 text-[10px] font-medium text-amber-bright">
                        Постоянный
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted tabular-nums">{client.phoneDisplay}</p>
                  {client.notes && (
                    <p className="mt-1 truncate text-[11px] text-amber-bright/85">{client.notes}</p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-semibold text-ink tabular-nums">
                    {formatRub(client.totalSpent)}
                  </p>
                  <p className="text-[11px] text-ink-dim tabular-nums">
                    Визитов: {client.visitsCount} · ср. {formatRub(client.avgCheck)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Client Detail Drawer */}
      <AnimatePresence>
        {activeClient && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveClient(null)}
              className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="liquid-glass-sheet relative z-10 max-h-[90dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-t-[26px] p-6 sm:rounded-[22px]"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-sculpt text-2xl text-ink sm:text-3xl">{activeClient.name}</h3>
                  <a
                    href={`tel:${activeClient.phone}`}
                    className="mt-1 inline-flex items-center gap-1.5 text-xs text-amber-bright tabular-nums"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {activeClient.phoneDisplay}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveClient(null)}
                  className="liquid-glass-subtle flex h-9 w-9 items-center justify-center rounded-full text-ink-muted"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="cedar-inset grid grid-cols-3 gap-2 p-3.5 text-center">
                <div>
                  <p className="text-[11px] text-ink-dim">Визиты</p>
                  <p className="text-sm font-semibold text-ink tabular-nums">
                    {activeClient.visitsCount}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-dim">Средний чек</p>
                  <p className="text-sm font-semibold text-ink tabular-nums">
                    {formatRub(activeClient.avgCheck)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-dim">Всего LTV</p>
                  <p className="text-sm font-semibold text-amber-bright tabular-nums">
                    {formatRub(activeClient.totalSpent)}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-ink-muted">
                  Заметки администратора (предпочтения по пару, веникам)
                </label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="w-full rounded-[14px] border border-ink/15 bg-obsidian/70 p-3 text-sm text-ink focus:border-amber focus:outline-none focus:ring-2 focus:ring-amber/20"
                />
                <button
                  type="button"
                  disabled={savingNotes}
                  onClick={saveNotes}
                  className="btn-ember-cta min-h-[42px] rounded-full px-5 text-xs font-semibold"
                >
                  {savingNotes ? 'Сохраняем...' : 'Сохранить заметку'}
                </button>
              </div>

              <div className="space-y-2 border-t border-ink/10 pt-4">
                <p className="text-xs font-medium text-ink-muted">История посещений</p>
                {activeClient.bookings.map((bk) => (
                  <div
                    key={bk.id}
                    className="cedar-inset flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-ink">
                        <span className="font-mono text-amber-bright">#{bk.code}</span> ·{' '}
                        {formatDateRu(bk.date)}
                      </p>
                      <p className="text-[11px] text-ink-muted tabular-nums">
                        {minutesToTime(bk.startMinute)}–{minutesToTime(bk.endMinute)} · {bk.status}
                      </p>
                    </div>
                    <span className="font-semibold text-ink tabular-nums">
                      {formatRub(bk.grandTotal)}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
