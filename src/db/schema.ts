import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  jsonb,
} from 'drizzle-orm/pg-core';

export interface AddonSnapshotItem {
  addonId: number;
  title: string;
  price: number;
  pricingType: 'fixed' | 'per_hour' | 'per_unit';
  quantity: number;
  lineTotal: number;
}

export const settings = pgTable('settings', {
  id: serial('id').primaryKey(),
  brandName: text('brand_name').notNull().default('СМОЛА'),
  city: text('city').notNull().default('Новосибирск'),
  address: text('address').notNull().default('ул. Сосновый бор, 14, корп. 2'),
  coordinatesLat: doublePrecision('coordinates_lat').notNull().default(55.0694),
  coordinatesLng: doublePrecision('coordinates_lng').notNull().default(82.8935),
  contactPhone: text('contact_phone').notNull().default('+7 (383) 294-18-40'),
  workingHoursLabel: text('working_hours_label').notNull().default('Ежедневно · 09:00–23:00'),
  workStartHour: integer('work_start_hour').notNull().default(9),
  workEndHour: integer('work_end_hour').notNull().default(23),
  minDurationHours: integer('min_duration_hours').notNull().default(3),
  maxDurationHours: integer('max_duration_hours').notNull().default(8),
  cleaningBufferMinutes: integer('cleaning_buffer_minutes').notNull().default(60),
  holdTtlMinutes: integer('hold_ttl_minutes').notNull().default(10),
  weekdayHourlyPrice: integer('weekday_hourly_price').notNull().default(2800),
  weekendHourlyPrice: integer('weekend_hourly_price').notNull().default(3800),
  baseGuestLimit: integer('base_guest_limit').notNull().default(6),
  maxGuests: integer('max_guests').notNull().default(12),
  extraGuestHourlyPrice: integer('extra_guest_hourly_price').notNull().default(400),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const priceOverrides = pgTable('price_overrides', {
  id: serial('id').primaryKey(),
  date: text('date').notNull().unique(),
  hourlyPrice: integer('hourly_price').notNull(),
  label: text('label').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const addons = pgTable('addons', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  price: integer('price').notNull(),
  pricingType: text('pricing_type').$type<'fixed' | 'per_hour' | 'per_unit'>().notNull().default('fixed'),
  imageUrl: text('image_url').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const clients = pgTable('clients', {
  id: serial('id').primaryKey(),
  phone: text('phone').notNull().unique(),
  name: text('name').notNull(),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  clientId: integer('client_id')
    .notNull()
    .references(() => clients.id, { onDelete: 'cascade' }),
  date: text('date').notNull(),
  startMinute: integer('start_minute').notNull(),
  endMinute: integer('end_minute').notNull(),
  bufferEndMinute: integer('buffer_end_minute').notNull(),
  guestsCount: integer('guests_count').notNull(),
  status: text('status')
    .$type<'pending' | 'confirmed' | 'completed' | 'cancelled' | 'rejected'>()
    .notNull()
    .default('pending'),
  source: text('source').$type<'web' | 'admin_manual'>().notNull().default('web'),
  hourlyRate: integer('hourly_rate').notNull(),
  basePriceTotal: integer('base_price_total').notNull(),
  extraGuestsTotal: integer('extra_guests_total').notNull().default(0),
  addonsTotal: integer('addons_total').notNull().default(0),
  discountTotal: integer('discount_total').notNull().default(0),
  grandTotal: integer('grand_total').notNull(),
  promoCode: text('promo_code'),
  addonsSnapshot: jsonb('addons_snapshot').$type<AddonSnapshotItem[]>().notNull().default([]),
  comment: text('comment').notNull().default(''),
  adminNotes: text('admin_notes').notNull().default(''),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const slotHolds = pgTable('slot_holds', {
  id: serial('id').primaryKey(),
  sessionToken: text('session_token').notNull(),
  date: text('date').notNull(),
  startMinute: integer('start_minute').notNull(),
  endMinute: integer('end_minute').notNull(),
  bufferEndMinute: integer('buffer_end_minute').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const blockedSlots = pgTable('blocked_slots', {
  id: serial('id').primaryKey(),
  date: text('date').notNull(),
  startMinute: integer('start_minute').notNull(),
  endMinute: integer('end_minute').notNull(),
  reason: text('reason').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const mediaItems = pgTable('media_items', {
  id: serial('id').primaryKey(),
  zone: text('zone')
    .$type<'steam' | 'chan' | 'lounge' | 'territory' | 'entry'>()
    .notNull(),
  title: text('title').notNull(),
  caption: text('caption').notNull(),
  imageUrl: text('image_url').notNull(),
  aspectRatio: text('aspect_ratio')
    .$type<'arch' | 'portrait' | 'landscape'>()
    .notNull()
    .default('landscape'),
  sortOrder: integer('sort_order').notNull().default(0),
  isVisible: boolean('is_visible').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const siteContent = pgTable('site_content', {
  id: serial('id').primaryKey(),
  section: text('section').$type<'included' | 'rules'>().notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isVisible: boolean('is_visible').notNull().default(true),
});

export const steamPromoConfig = pgTable('steam_promo_config', {
  id: serial('id').primaryKey(),
  isEnabled: boolean('is_enabled').notNull().default(true),
  promoCode: text('promo_code').notNull().default('SMOLA15'),
  discountType: text('discount_type').$type<'percent' | 'fixed'>().notNull().default('percent'),
  discountValue: integer('discount_value').notNull().default(15),
  headline: text('headline').notNull().default('Тёплый приём в будни и выходные'),
  subheadline: text('subheadline')
    .notNull()
    .default('Секретная скидка 15% на первое бронирование бани и сибирского чана'),
  imageUrl: text('image_url').notNull().default('/images/promo-steam.webp'),
  validUntil: text('valid_until'),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export type SettingsRow = typeof settings.$inferSelect;
export type PriceOverrideRow = typeof priceOverrides.$inferSelect;
export type AddonRow = typeof addons.$inferSelect;
export type ClientRow = typeof clients.$inferSelect;
export type BookingRow = typeof bookings.$inferSelect;
export type SlotHoldRow = typeof slotHolds.$inferSelect;
export type BlockedSlotRow = typeof blockedSlots.$inferSelect;
export type MediaItemRow = typeof mediaItems.$inferSelect;
export type SiteContentRow = typeof siteContent.$inferSelect;
export type SteamPromoConfigRow = typeof steamPromoConfig.$inferSelect;
