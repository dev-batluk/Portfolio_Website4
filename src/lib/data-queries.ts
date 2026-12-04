import { asc, eq, gte, lt } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import type { SettingsRow, SteamPromoConfigRow } from '@/db/schema';
import { todayIso } from './dates';
import { findNearestFreeSlot } from './slots';

export async function getAppSettings(): Promise<SettingsRow> {
  const db = await getDb();
  const rows = await db.select().from(schema.settings).limit(1);
  if (!rows[0]) {
    throw new Error('Settings row missing');
  }
  return rows[0];
}

export async function getSteamPromoConfig(): Promise<SteamPromoConfigRow> {
  const db = await getDb();
  const rows = await db.select().from(schema.steamPromoConfig).limit(1);
  if (!rows[0]) {
    throw new Error('Steam promo config row missing');
  }
  return rows[0];
}

export async function purgeExpiredHolds(): Promise<void> {
  const db = await getDb();
  await db.delete(schema.slotHolds).where(lt(schema.slotHolds.expiresAt, new Date()));
}

export async function getPublicBootstrapData() {
  const db = await getDb();
  await purgeExpiredHolds();

  const today = todayIso();
  const [settingsRows, promoRows, overrides, bookings, holds, blocks, activeAddons, visibleMedia, contentRows] =
    await Promise.all([
      db.select().from(schema.settings).limit(1),
      db.select().from(schema.steamPromoConfig).limit(1),
      db.select().from(schema.priceOverrides).where(gte(schema.priceOverrides.date, today)),
      db.select().from(schema.bookings).where(gte(schema.bookings.date, today)),
      db.select().from(schema.slotHolds).where(gte(schema.slotHolds.date, today)),
      db.select().from(schema.blockedSlots).where(gte(schema.blockedSlots.date, today)),
      db
        .select()
        .from(schema.addons)
        .where(eq(schema.addons.isActive, true))
        .orderBy(asc(schema.addons.sortOrder), asc(schema.addons.id)),
      db
        .select()
        .from(schema.mediaItems)
        .where(eq(schema.mediaItems.isVisible, true))
        .orderBy(asc(schema.mediaItems.sortOrder), asc(schema.mediaItems.id)),
      db
        .select()
        .from(schema.siteContent)
        .where(eq(schema.siteContent.isVisible, true))
        .orderBy(asc(schema.siteContent.sortOrder), asc(schema.siteContent.id)),
    ]);

  const appSettings = settingsRows[0];
  if (!appSettings) throw new Error('Settings row missing');

  const nearestFreeSlot = findNearestFreeSlot({
    settings: appSettings,
    overrides,
    bookings,
    holds,
    blocks,
  });

  return {
    settings: appSettings,
    nearestFreeSlot,
    steamPromo: promoRows[0] ?? null,
    addons: activeAddons,
    media: visibleMedia,
    included: contentRows.filter((c) => c.section === 'included'),
    rules: contentRows.filter((c) => c.section === 'rules'),
  };
}
