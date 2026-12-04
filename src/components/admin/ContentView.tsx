'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Save, Trash2, Upload } from 'lucide-react';
import type {
  MediaItemRow,
  SettingsRow,
  SiteContentRow,
  SteamPromoConfigRow,
} from '@/db/schema';
import { GlassSelect, GlassSwitch } from '@/components/ui/GlassControls';

const ZONE_LABELS_RU: Record<string, string> = {
  steam: 'Парная',
  chan: 'Сибирский чан',
  lounge: 'Гостиная',
  territory: 'Территория',
  entry: 'Въезд / Парковка',
};

const ZONE_OPTIONS = [
  { value: 'steam', label: 'Парная' },
  { value: 'chan', label: 'Сибирский чан' },
  { value: 'lounge', label: 'Гостиная' },
  { value: 'territory', label: 'Территория' },
  { value: 'entry', label: 'Въезд / Парковка' },
] as const;

const RATIO_OPTIONS = [
  { value: 'landscape', label: 'Панорамная (16:10)' },
  { value: 'arch', label: 'Арка (3:4)' },
  { value: 'portrait', label: 'Портретная (4:5)' },
] as const;

const SECTION_OPTIONS = [
  { value: 'included', label: 'Что уже включено' },
  { value: 'rules', label: 'Честные правила' },
] as const;

const DISCOUNT_TYPE_OPTIONS = [
  { value: 'percent', label: 'Процент (%)' },
  { value: 'fixed', label: 'Фикс (₽)' },
] as const;

export function ContentView() {
  const [tab, setTab] = useState<'media' | 'texts' | 'steam'>('media');
  const [settings, setSettings] = useState<SettingsRow | null>(null);
  const [steamPromo, setSteamPromo] = useState<SteamPromoConfigRow | null>(null);
  const [media, setMedia] = useState<MediaItemRow[]>([]);
  const [included, setIncluded] = useState<SiteContentRow[]>([]);
  const [rules, setRules] = useState<SiteContentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Upload media form
  const [mediaZone, setMediaZone] = useState<MediaItemRow['zone']>('steam');
  const [mediaTitle, setMediaTitle] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [mediaRatio, setMediaRatio] = useState<MediaItemRow['aspectRatio']>('landscape');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // New text item
  const [newSection, setNewSection] = useState<'included' | 'rules'>('included');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const loadContent = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/content', { cache: 'no-store' });
      const json = (await res.json()) as {
        success: boolean;
        data?: {
          settings: SettingsRow;
          steamPromo: SteamPromoConfigRow;
          media: MediaItemRow[];
          included: SiteContentRow[];
          rules: SiteContentRow[];
        };
      };
      if (json.success && json.data) {
        setSettings(json.data.settings);
        setSteamPromo(json.data.steamPromo);
        setMedia(json.data.media);
        setIncluded(json.data.included);
        setRules(json.data.rules);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadContent();
    }, 0);
    return () => clearTimeout(t);
  }, [loadContent]);

  const uploadNewMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaFile || !mediaTitle.trim()) return;
    setUploadingMedia(true);
    try {
      const fd = new FormData();
      fd.append('file', mediaFile);
      fd.append('zone', mediaZone);
      fd.append('title', mediaTitle.trim());
      fd.append('caption', mediaCaption.trim());
      fd.append('aspectRatio', mediaRatio);
      const res = await fetch('/api/admin/media', { method: 'POST', body: fd });
      if (res.ok) {
        setMediaTitle('');
        setMediaCaption('');
        setMediaFile(null);
        showToast('Фото добавлено в галерею');
        await loadContent();
      }
    } finally {
      setUploadingMedia(false);
    }
  };

  const toggleMediaVisibility = async (item: MediaItemRow) => {
    await fetch(`/api/admin/media/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isVisible: !item.isVisible }),
    });
    await loadContent();
  };

  const moveMediaOrder = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    const cur = media[index];
    const target = media[targetIdx];
    if (!cur || !target) return;

    await Promise.all([
      fetch(`/api/admin/media/${cur.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sortOrder: target.sortOrder }),
      }),
      fetch(`/api/admin/media/${target.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sortOrder: cur.sortOrder }),
      }),
    ]);
    await loadContent();
  };

  const deleteMedia = async (id: number) => {
    await fetch(`/api/admin/media/${id}`, { method: 'DELETE' });
    showToast('Фотография удалена');
    await loadContent();
  };

  const saveContacts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const res = await fetch('/api/admin/pricing/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brandName: settings.brandName,
        city: settings.city,
        address: settings.address,
        coordinatesLat: settings.coordinatesLat,
        coordinatesLng: settings.coordinatesLng,
        contactPhone: settings.contactPhone,
        workingHoursLabel: settings.workingHoursLabel,
      }),
    });
    if (res.ok) showToast('Контакты и адрес обновлены');
  };

  const saveContentItem = async (item: SiteContentRow) => {
    const res = await fetch(`/api/admin/content/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: item.title, body: item.body }),
    });
    if (res.ok) showToast('Текст обновлён');
  };

  const addContentItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    const res = await fetch('/api/admin/content/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        section: newSection,
        title: newTitle.trim(),
        body: newBody.trim(),
      }),
    });
    if (res.ok) {
      setNewTitle('');
      setNewBody('');
      showToast('Пункт добавлен');
      await loadContent();
    }
  };

  const deleteContentItem = async (id: number) => {
    await fetch(`/api/admin/content/items/${id}`, { method: 'DELETE' });
    showToast('Пункт удалён');
    await loadContent();
  };

  const saveSteamPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!steamPromo) return;
    const res = await fetch('/api/admin/steam-promo', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        isEnabled: steamPromo.isEnabled,
        promoCode: steamPromo.promoCode,
        discountType: steamPromo.discountType,
        discountValue: steamPromo.discountValue,
        headline: steamPromo.headline,
        subheadline: steamPromo.subheadline,
        imageUrl: steamPromo.imageUrl,
        validUntil: steamPromo.validUntil || null,
      }),
    });
    if (res.ok) {
      showToast('Настройки «Запотевшего стекла» сохранены');
      await loadContent();
    }
  };

  if (loading) {
    return <div className="h-96 animate-pulse rounded-[22px] bg-slate-dark" />;
  }

  return (
    <div className="space-y-6">
      <h1 className="font-sculpt text-3xl text-ink sm:text-4xl">Контент и медиа</h1>

      {/* Sub-tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {[
          { id: 'media', label: 'Галерея' },
          { id: 'texts', label: 'Тексты и контакты' },
          { id: 'steam', label: 'Запотевшее стекло' },
        ].map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'media' | 'texts' | 'steam')}
              className={`relative min-h-[40px] shrink-0 rounded-full border px-4 text-xs font-medium transition ${
                active
                  ? 'border-amber/70 font-semibold text-obsidian'
                  : 'border-ink/12 bg-slate-dark/70 text-ink-muted hover:text-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="admin-content-tab"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className="btn-ember-cta absolute inset-0 rounded-full"
                />
              )}
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      {toast && (
        <div className="rounded-[14px] border border-emerald-muted/40 bg-emerald-muted/15 px-4 py-2.5 text-xs text-ink">
          {toast}
        </div>
      )}

      {/* TAB 1: MEDIA GALLERY */}
      {tab === 'media' && (
        <div className="space-y-6">
          <form onSubmit={uploadNewMedia} className="cedar-panel space-y-4 rounded-[22px] p-5.5">
            <h2 className="font-sculpt text-2xl text-ink">Добавить фотографию</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <GlassSelect
                value={mediaZone}
                onChange={setMediaZone}
                options={ZONE_OPTIONS}
                ariaLabel="Зона усадьбы"
              />
              <GlassSelect
                value={mediaRatio}
                onChange={setMediaRatio}
                options={RATIO_OPTIONS}
                ariaLabel="Формат кадра"
              />
              <input
                required
                placeholder="Заголовок кадра"
                value={mediaTitle}
                onChange={(e) => setMediaTitle(e.target.value)}
                className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink focus:border-amber focus:outline-none"
              />
              <input
                placeholder="Подпись (опционально)"
                value={mediaCaption}
                onChange={(e) => setMediaCaption(e.target.value)}
                className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink focus:border-amber focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="liquid-glass-subtle inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full px-4 text-xs text-ink transition hover:border-amber">
                <Upload className="h-3.5 w-3.5 text-amber-bright" />
                <span>{mediaFile ? mediaFile.name : 'Выбрать файл (WebP/JPEG/PNG)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setMediaFile(e.target.files?.[0] ?? null)}
                />
              </label>

              <button
                type="submit"
                disabled={uploadingMedia || !mediaFile}
                className="btn-ember-cta min-h-[42px] rounded-full px-5 text-xs font-semibold disabled:opacity-45"
              >
                {uploadingMedia ? 'Оптимизация...' : 'Загрузить в галерею'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {media.map((item, idx) => (
              <div
                key={item.id}
                className={`cedar-panel overflow-hidden rounded-[20px] transition ${
                  item.isVisible ? '' : 'opacity-55'
                }`}
              >
                <div className="relative aspect-[16/10]">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="photo-grade h-full w-full object-cover"
                  />
                  <span className="liquid-glass-subtle absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-amber-bright">
                    {ZONE_LABELS_RU[item.zone] ?? item.zone}
                  </span>
                </div>
                <div className="space-y-3 p-4">
                  <div>
                    <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                    <p className="truncate text-xs text-ink-muted">{item.caption}</p>
                  </div>
                  <div className="flex items-center justify-between border-t border-ink/10 pt-2.5">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveMediaOrder(idx, -1)}
                        className="liquid-glass-subtle flex h-8 w-8 items-center justify-center rounded-full text-ink-muted disabled:opacity-30"
                        aria-label="Выше"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === media.length - 1}
                        onClick={() => moveMediaOrder(idx, 1)}
                        className="liquid-glass-subtle flex h-8 w-8 items-center justify-center rounded-full text-ink-muted disabled:opacity-30"
                        aria-label="Ниже"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleMediaVisibility(item)}
                        className="liquid-glass-subtle flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:text-ink"
                        aria-label="Показать или скрыть"
                      >
                        {item.isVisible ? (
                          <Eye className="h-3.5 w-3.5" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMedia(item.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-terracotta/30 text-terracotta transition hover:bg-terracotta/15"
                        aria-label="Удалить фото"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: TEXTS & CONTACTS */}
      {tab === 'texts' && (
        <div className="space-y-6">
          {settings && (
            <form onSubmit={saveContacts} className="cedar-panel space-y-4 rounded-[22px] p-5.5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-sculpt text-2xl text-ink">Контакты и адрес</h2>
                <button
                  type="submit"
                  className="btn-ember-cta inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
                >
                  <Save className="h-3.5 w-3.5" />
                  Сохранить
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  value={settings.address}
                  onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                  placeholder="Адрес"
                  className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink focus:border-amber focus:outline-none"
                />
                <input
                  value={settings.contactPhone}
                  onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                  placeholder="Телефон"
                  className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink tabular-nums focus:border-amber focus:outline-none"
                />
                <input
                  value={settings.workingHoursLabel}
                  onChange={(e) =>
                    setSettings({ ...settings, workingHoursLabel: e.target.value })
                  }
                  placeholder="Часы работы"
                  className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink focus:border-amber focus:outline-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.0001"
                    value={settings.coordinatesLat}
                    onChange={(e) =>
                      setSettings({ ...settings, coordinatesLat: Number(e.target.value) })
                    }
                    className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 font-mono text-xs text-ink focus:border-amber focus:outline-none"
                  />
                  <input
                    type="number"
                    step="0.0001"
                    value={settings.coordinatesLng}
                    onChange={(e) =>
                      setSettings({ ...settings, coordinatesLng: Number(e.target.value) })
                    }
                    className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 font-mono text-xs text-ink focus:border-amber focus:outline-none"
                  />
                </div>
              </div>
            </form>
          )}

          {[
            { label: 'Что уже включено (/space)', items: included, setter: setIncluded },
            { label: 'Честные правила (/info)', items: rules, setter: setRules },
          ].map((group) => (
            <div key={group.label} className="cedar-panel space-y-4 rounded-[22px] p-5.5">
              <h2 className="font-sculpt text-2xl text-ink">{group.label}</h2>
              <div className="space-y-3">
                {group.items.map((item, idx) => (
                  <div key={item.id} className="cedar-inset space-y-2.5 p-3.5">
                    <input
                      value={item.title}
                      onChange={(e) =>
                        group.setter(
                          group.items.map((row, i) =>
                            i === idx ? { ...row, title: e.target.value } : row
                          )
                        )
                      }
                      className="min-h-[38px] w-full rounded-[12px] border border-ink/12 bg-slate-dark px-3 text-xs font-medium text-ink focus:border-amber focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={item.body}
                      onChange={(e) =>
                        group.setter(
                          group.items.map((row, i) =>
                            i === idx ? { ...row, body: e.target.value } : row
                          )
                        )
                      }
                      className="w-full rounded-[12px] border border-ink/12 bg-slate-dark p-2.5 text-xs text-ink-muted focus:border-amber focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => saveContentItem(item)}
                        className="min-h-[34px] rounded-full border border-amber/35 bg-amber/15 px-3.5 text-[11px] font-medium text-amber-bright transition hover:bg-amber/25"
                      >
                        Сохранить
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteContentItem(item.id)}
                        className="min-h-[34px] rounded-full border border-terracotta/30 px-3 text-[11px] text-terracotta transition hover:bg-terracotta/15"
                      >
                        Удалить
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Add new content item */}
          <form onSubmit={addContentItem} className="cedar-panel space-y-3 rounded-[22px] p-5.5">
            <h3 className="text-sm font-medium text-ink">Добавить новый пункт</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <GlassSelect
                value={newSection}
                onChange={setNewSection}
                options={SECTION_OPTIONS}
                ariaLabel="Раздел сайта"
              />
              <input
                required
                placeholder="Заголовок"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="min-h-[42px] rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-xs text-ink focus:border-amber focus:outline-none sm:col-span-2"
              />
            </div>
            <textarea
              required
              rows={2}
              placeholder="Описание"
              value={newBody}
              onChange={(e) => setNewBody(e.target.value)}
              className="w-full rounded-[14px] border border-ink/15 bg-obsidian/70 p-3 text-xs text-ink focus:border-amber focus:outline-none"
            />
            <button
              type="submit"
              className="btn-ember-cta inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              Добавить пункт
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: STEAM WIPE PROMO CONFIG */}
      {tab === 'steam' && steamPromo && (
        <form onSubmit={saveSteamPromo} className="cedar-panel space-y-5 rounded-[22px] p-5.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-sculpt text-2xl text-ink">Блок «Запотевшее стекло»</h2>
              <p className="text-xs text-ink-muted">
                Интерактивный промо-блок в нижней части главной страницы.
              </p>
            </div>
            <div className="cedar-inset rounded-full px-4 py-2">
              <GlassSwitch
                checked={steamPromo.isEnabled}
                onChange={(checked) => setSteamPromo({ ...steamPromo, isEnabled: checked })}
                label="Включён на сайте"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-ink-muted">Промокод</label>
              <input
                value={steamPromo.promoCode}
                onChange={(e) =>
                  setSteamPromo({ ...steamPromo, promoCode: e.target.value.toUpperCase() })
                }
                className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 font-mono text-sm text-amber-bright uppercase focus:border-amber focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-ink-muted">Тип скидки</label>
                <GlassSelect
                  value={steamPromo.discountType}
                  onChange={(val) => setSteamPromo({ ...steamPromo, discountType: val })}
                  options={DISCOUNT_TYPE_OPTIONS}
                  ariaLabel="Тип скидки"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-ink-muted">Значение</label>
                <input
                  type="number"
                  value={steamPromo.discountValue}
                  onChange={(e) =>
                    setSteamPromo({ ...steamPromo, discountValue: Number(e.target.value) })
                  }
                  className="min-h-[42px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3 text-sm text-ink tabular-nums focus:border-amber focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-ink-muted">Заголовок</label>
              <input
                value={steamPromo.headline}
                onChange={(e) => setSteamPromo({ ...steamPromo, headline: e.target.value })}
                className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink focus:border-amber focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-ink-muted">Действует до (YYYY-MM-DD)</label>
              <input
                type="date"
                value={steamPromo.validUntil ?? ''}
                onChange={(e) =>
                  setSteamPromo({ ...steamPromo, validUntil: e.target.value || null })
                }
                className="min-h-[44px] w-full rounded-[14px] border border-ink/15 bg-obsidian/70 px-3.5 text-sm text-ink focus:border-amber focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-ink-muted">Подзаголовок</label>
            <textarea
              rows={2}
              value={steamPromo.subheadline}
              onChange={(e) => setSteamPromo({ ...steamPromo, subheadline: e.target.value })}
              className="w-full rounded-[14px] border border-ink/15 bg-obsidian/70 p-3 text-sm text-ink focus:border-amber focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <img
              src={steamPromo.imageUrl}
              alt="Фон стекла"
              className="photo-grade h-20 w-32 rounded-[14px] border border-ink/15 object-cover"
            />
            <label className="liquid-glass-subtle inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full px-4 text-xs text-ink transition hover:border-amber">
              <Upload className="h-3.5 w-3.5 text-amber-bright" />
              Заменить фото под стеклом
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const fd = new FormData();
                  fd.append('file', file);
                  fd.append('folder', 'promo');
                  const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
                  const json = (await res.json()) as { success: boolean; data?: { url: string } };
                  if (json.success && json.data) {
                    setSteamPromo({ ...steamPromo, imageUrl: json.data.url });
                  }
                }}
              />
            </label>
          </div>

          <button
            type="submit"
            className="btn-ember-cta inline-flex min-h-[46px] items-center gap-2 rounded-full px-6 text-xs font-semibold"
          >
            <Save className="h-4 w-4" />
            Сохранить настройки стекла
          </button>
        </form>
      )}
    </div>
  );
}
