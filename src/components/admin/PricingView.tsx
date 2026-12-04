'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Save, Trash2, Upload } from 'lucide-react';
import type { AddonRow, PriceOverrideRow, SettingsRow } from '@/db/schema';
import { GlassSelect, GlassSwitch } from '@/components/ui/GlassControls';
import { formatDateRu, todayIso } from '@/lib/dates';
import { formatRub } from '@/lib/format';

const PRICING_TYPE_OPTIONS = [
  { value: 'fixed', label: 'За визит' },
  { value: 'per_unit', label: 'За шт.' },
  { value: 'per_hour', label: 'За час' },
] as const;

export function PricingView() {
  const [settings, setSettings] = useState<SettingsRow | null>(null);
  const [overrides, setOverrides] = useState<PriceOverrideRow[]>([]);
  const [addons, setAddons] = useState<AddonRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Holiday override form
  const [newOverrideDate, setNewOverrideDate] = useState(todayIso());
  const [newOverridePrice, setNewOverridePrice] = useState(4500);
  const [newOverrideLabel, setNewOverrideLabel] = useState('Праздничный день');

  // New addon form
  const [newAddonTitle, setNewAddonTitle] = useState('');
  const [newAddonDesc, setNewAddonDesc] = useState('');
  const [newAddonPrice, setNewAddonPrice] = useState(1000);
  const [newAddonType, setNewAddonType] = useState<'fixed' | 'per_hour' | 'per_unit'>('fixed');
  const [newAddonImg, setNewAddonImg] = useState('/images/addons/aroma.webp');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/pricing', { cache: 'no-store' });
      const json = (await res.json()) as {
        success: boolean;
        data?: { settings: SettingsRow; overrides: PriceOverrideRow[]; addons: AddonRow[] };
      };
      if (json.success && json.data) {
        setSettings(json.data.settings);
        setOverrides(json.data.overrides);
        setAddons(json.data.addons);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const res = await fetch('/api/admin/pricing/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        weekdayHourlyPrice: settings.weekdayHourlyPrice,
        weekendHourlyPrice: settings.weekendHourlyPrice,
        baseGuestLimit: settings.baseGuestLimit,
        maxGuests: settings.maxGuests,
        extraGuestHourlyPrice: settings.extraGuestHourlyPrice,
        minDurationHours: settings.minDurationHours,
        maxDurationHours: settings.maxDurationHours,
        cleaningBufferMinutes: settings.cleaningBufferMinutes,
        workStartHour: settings.workStartHour,
        workEndHour: settings.workEndHour,
        holdTtlMinutes: settings.holdTtlMinutes,
      }),
    });
    if (res.ok) {
      showToast('Тарифы и правила расписания сохранены');
      await loadData();
    }
  };

  const addOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/pricing/overrides', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: newOverrideDate,
        hourlyPrice: newOverridePrice,
        label: newOverrideLabel,
      }),
    });
    if (res.ok) {
      showToast('Особая дата добавлена');
      await loadData();
    }
  };

  const deleteOverride = async (id: number) => {
    await fetch(`/api/admin/pricing/overrides/${id}`, { method: 'DELETE' });
    showToast('Особая дата удалена');
    await loadData();
  };

  const updateAddon = async (addon: AddonRow) => {
    const res = await fetch(`/api/admin/pricing/addons/${addon.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: addon.title,
        description: addon.description,
        price: addon.price,
        pricingType: addon.pricingType,
        imageUrl: addon.imageUrl,
        isActive: addon.isActive,
      }),
    });
    if (res.ok) {
      showToast(`Услуга «${addon.title}» обновлена`);
      await loadData();
    }
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', 'addons');
    const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
    const json = (await res.json()) as { success: boolean; data?: { url: string } };
    return json.success && json.data ? json.data.url : null;
  };

  const createAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddonTitle.trim()) return;
    const res = await fetch('/api/admin/pricing/addons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: newAddonTitle.trim(),
        description: newAddonDesc.trim() || 'Дополнительная опция к парению',
        price: newAddonPrice,
        pricingType: newAddonType,
        imageUrl: newAddonImg,
        isActive: true,
      }),
    });
    if (res.ok) {
      setNewAddonTitle('');
      setNewAddonDesc('');
      showToast('Новая услуга добавлена');
      await loadData();
    }
  };

  const deleteAddon = async (id: number) => {
    await fetch(`/api/admin/pricing/addons/${id}`, { method: 'DELETE' });
    showToast('Услуга удалена');
    await loadData();
  };

  if (loading || !settings) {
    return <div className="h-96 animate-pulse rounded-[22px] bg-slate-dark" />;
  }

  return (
    <div className="space-y-8">
      <h1 className="font-sculpt text-3xl text-ink sm:text-4xl">Цены и услуги</h1>

      {toast && (
        <div className="rounded-[14px] border border-emerald-muted/40 bg-emerald-muted/15 px-4 py-2.5 text-xs text-ink">
          {toast}
        </div>
      )}

      {/* Global Tariffs & Rules */}
      <form onSubmit={saveSettings} className="cedar-panel space-y-5 rounded-[22px] p-5.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-sculpt text-2xl text-ink">Базовые тарифы и лимиты</h2>
          <button
            type="submit"
            className="btn-ember-cta inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" />
            Сохранить
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {[
            { label: 'Будни (₽/ч)', key: 'weekdayHourlyPrice' as const },
            { label: 'Выходные (₽/ч)', key: 'weekendHourlyPrice' as const },
            { label: 'Базовых гостей', key: 'baseGuestLimit' as const },
            { label: 'Макс. гостей', key: 'maxGuests' as const },
            { label: 'Доплата за гостя (₽/ч)', key: 'extraGuestHourlyPrice' as const },
            { label: 'Мин. длительность (ч)', key: 'minDurationHours' as const },
            { label: 'Буфер уборки (мин)', key: 'cleaningBufferMinutes' as const },
            { label: 'Холд слота (мин)', key: 'holdTtlMinutes' as const },
            { label: 'Открытие (час)', key: 'workStartHour' as const },
            { label: 'Закрытие (час)', key: 'workEndHour' as const },
          ].map((field) => (
            <div key={field.key}>
              <label className="mb-1 block text-[11px] text-ink-muted">{field.label}</label>
              <input
                type="number"
                value={settings[field.key]}
                onChange={(e) =>
                  setSettings({ ...settings, [field.key]: Number(e.target.value) })
                }
                className="min-h-[42px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-sm text-ink tabular-nums focus:border-amber focus:outline-none"
              />
            </div>
          ))}
        </div>
      </form>

      {/* Special Dates */}
      <section className="cedar-panel space-y-4 rounded-[22px] p-5.5">
        <h2 className="font-sculpt text-2xl text-ink">Особые и праздничные даты</h2>

        <form onSubmit={addOverride} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input
            type="date"
            value={newOverrideDate}
            onChange={(e) => setNewOverrideDate(e.target.value)}
            className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink focus:border-amber focus:outline-none"
          />
          <input
            type="number"
            value={newOverridePrice}
            onChange={(e) => setNewOverridePrice(Number(e.target.value))}
            placeholder="Цена ₽/ч"
            className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink tabular-nums focus:border-amber focus:outline-none"
          />
          <input
            type="text"
            value={newOverrideLabel}
            onChange={(e) => setNewOverrideLabel(e.target.value)}
            placeholder="Название тарифа"
            className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink focus:border-amber focus:outline-none"
          />
          <button
            type="submit"
            className="liquid-glass-subtle inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full border-amber/40 text-xs font-medium text-amber-bright transition hover:bg-amber/15"
          >
            <Plus className="h-3.5 w-3.5" />
            Назначить
          </button>
        </form>

        <div className="divide-y divide-ink/10 border-t border-ink/10">
          {overrides.map((ov) => (
            <div key={ov.id} className="flex items-center justify-between py-3 text-xs">
              <div>
                <span className="mr-3 font-medium text-amber-bright tabular-nums">
                  {formatDateRu(ov.date)}
                </span>
                <span className="text-ink">{ov.label}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold text-ink tabular-nums">
                  {formatRub(ov.hourlyPrice)}/ч
                </span>
                <button
                  type="button"
                  onClick={() => deleteOverride(ov.id)}
                  className="text-terracotta transition hover:text-ink"
                  aria-label="Удалить особый тариф"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Add-ons CRUD */}
      <section className="cedar-panel space-y-5 rounded-[22px] p-5.5">
        <h2 className="font-sculpt text-2xl text-ink">Дополнительные услуги</h2>

        <div className="space-y-3">
          {addons.map((addon, idx) => (
            <div
              key={addon.id}
              className="cedar-inset flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
            >
              <label className="group relative h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-[12px] border border-ink/12">
                <img
                  src={addon.imageUrl}
                  alt={addon.title}
                  className="photo-grade h-full w-full object-cover"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 transition group-hover:opacity-100">
                  <Upload className="h-4 w-4 text-ink" />
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await uploadImage(file);
                    if (url) {
                      const next = addons.map((a, i) => (i === idx ? { ...a, imageUrl: url } : a));
                      setAddons(next);
                    }
                  }}
                />
              </label>

              <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-4">
                <input
                  value={addon.title}
                  onChange={(e) =>
                    setAddons(addons.map((a, i) => (i === idx ? { ...a, title: e.target.value } : a)))
                  }
                  className="min-h-[42px] rounded-[12px] border border-ink/12 bg-slate-dark px-3 text-xs text-ink focus:border-amber focus:outline-none sm:col-span-2"
                />
                <input
                  type="number"
                  value={addon.price}
                  onChange={(e) =>
                    setAddons(
                      addons.map((a, i) => (i === idx ? { ...a, price: Number(e.target.value) } : a))
                    )
                  }
                  className="min-h-[42px] rounded-[12px] border border-ink/12 bg-slate-dark px-3 text-xs text-ink tabular-nums focus:border-amber focus:outline-none"
                />
                <GlassSelect
                  value={addon.pricingType}
                  onChange={(val) =>
                    setAddons(
                      addons.map((a, i) => (i === idx ? { ...a, pricingType: val } : a))
                    )
                  }
                  options={PRICING_TYPE_OPTIONS}
                  ariaLabel="Тип тарификации"
                />
                <input
                  value={addon.description}
                  onChange={(e) =>
                    setAddons(
                      addons.map((a, i) => (i === idx ? { ...a, description: e.target.value } : a))
                    )
                  }
                  className="min-h-[40px] rounded-[12px] border border-ink/12 bg-slate-dark px-3 text-xs text-ink-muted focus:border-amber focus:outline-none sm:col-span-3"
                />
                <div className="flex items-center">
                  <GlassSwitch
                    checked={addon.isActive}
                    onChange={(checked) =>
                      setAddons(addons.map((a, i) => (i === idx ? { ...a, isActive: checked } : a)))
                    }
                    label="Активна"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => updateAddon(addon)}
                  className="min-h-[38px] rounded-full border border-amber/40 bg-amber/18 px-4 text-xs font-medium text-amber-bright transition hover:bg-amber/28"
                >
                  Сохранить
                </button>
                <button
                  type="button"
                  onClick={() => deleteAddon(addon.id)}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-terracotta/30 text-terracotta transition hover:bg-terracotta/15"
                  aria-label="Удалить услугу"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Add new addon */}
        <form
          onSubmit={createAddon}
          className="grid grid-cols-1 gap-3 border-t border-ink/10 pt-4 sm:grid-cols-5"
        >
          <input
            required
            placeholder="Название новой услуги"
            value={newAddonTitle}
            onChange={(e) => setNewAddonTitle(e.target.value)}
            className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink focus:border-amber focus:outline-none sm:col-span-2"
          />
          <input
            type="number"
            placeholder="Цена"
            value={newAddonPrice}
            onChange={(e) => setNewAddonPrice(Number(e.target.value))}
            className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink tabular-nums focus:border-amber focus:outline-none"
          />
          <GlassSelect
            value={newAddonType}
            onChange={setNewAddonType}
            options={PRICING_TYPE_OPTIONS}
            ariaLabel="Тип тарификации новой услуги"
          />
          <button
            type="submit"
            className="btn-ember-cta min-h-[42px] rounded-full px-4 text-xs font-semibold"
          >
            + Добавить
          </button>
          <input
            placeholder="Краткое описание"
            value={newAddonDesc}
            onChange={(e) => setNewAddonDesc(e.target.value)}
            className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink focus:border-amber focus:outline-none sm:col-span-4"
          />
          <label className="liquid-glass-subtle flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-[14px] px-3 text-xs text-ink-muted transition hover:text-ink">
            <Upload className="h-3.5 w-3.5 text-amber-bright" />
            <span>Фото</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const url = await uploadImage(file);
                if (url) setNewAddonImg(url);
              }}
            />
          </label>
        </form>
      </section>
    </div>
  );
}
