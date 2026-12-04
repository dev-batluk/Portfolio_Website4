import { z } from 'zod';
import { isValidRuPhone } from './format';

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Некорректный формат даты');

const safeImageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(180000)
  .refine(
    (val) => /^(\/[^/]|https:\/\/|data:image\/webp;base64,)/i.test(val),
    'Недопустимый URL изображения'
  );

export const holdCreateSchema = z.object({
  sessionToken: z.string().min(8).max(128),
  date: isoDateSchema,
  startMinute: z.number().int().min(0).max(1440),
  durationHours: z.number().int().min(1).max(14),
});

export const holdDeleteSchema = z.object({
  sessionToken: z.string().min(8).max(128),
});

export const promoValidateSchema = z.object({
  code: z.string().trim().min(1, 'Введите промокод').max(40),
});

export const bookingCreateSchema = z.object({
  sessionToken: z.string().min(8).max(128),
  date: isoDateSchema,
  startMinute: z.number().int().min(0).max(1440),
  durationHours: z.number().int().min(1).max(14),
  guestsCount: z.number().int().min(1).max(30),
  name: z.string().trim().min(2, 'Укажите имя').max(80),
  phone: z
    .string()
    .trim()
    .refine((val) => isValidRuPhone(val), 'Укажите корректный номер телефона (+7...)'),
  comment: z.string().trim().max(500).optional().default(''),
  promoCode: z.string().trim().max(40).optional().nullable(),
  selectedAddons: z
    .array(
      z.object({
        addonId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .optional()
    .default([]),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Некорректный email'),
  password: z.string().min(1, 'Введите пароль'),
});

export const adminManualBookingSchema = z.object({
  date: isoDateSchema,
  startMinute: z.number().int().min(0).max(1440),
  durationHours: z.number().int().min(1).max(14),
  guestsCount: z.number().int().min(1).max(30),
  name: z.string().trim().min(2, 'Укажите имя').max(80),
  phone: z
    .string()
    .trim()
    .refine((val) => isValidRuPhone(val), 'Укажите корректный номер телефона'),
  comment: z.string().trim().max(500).optional().default(''),
  selectedAddons: z
    .array(
      z.object({
        addonId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .optional()
    .default([]),
});

export const adminBookingPatchSchema = z.object({
  action: z.enum(['confirm', 'reject', 'complete', 'cancel', 'reschedule', 'update_notes']),
  date: isoDateSchema.optional(),
  startMinute: z.number().int().min(0).max(1440).optional(),
  durationHours: z.number().int().min(1).max(14).optional(),
  adminNotes: z.string().trim().max(500).optional(),
});

export const adminBlockCreateSchema = z.object({
  date: isoDateSchema,
  startMinute: z.number().int().min(0).max(1440),
  durationHours: z.number().int().min(1).max(14),
  reason: z.string().trim().min(2, 'Укажите причину').max(120),
});

export const adminClientPatchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const adminSettingsPatchSchema = z.object({
  brandName: z.string().trim().min(1).max(40).optional(),
  city: z.string().trim().min(1).max(60).optional(),
  address: z.string().trim().min(3).max(160).optional(),
  coordinatesLat: z.number().min(-90).max(90).optional(),
  coordinatesLng: z.number().min(-180).max(180).optional(),
  contactPhone: z.string().trim().min(5).max(40).optional(),
  workingHoursLabel: z.string().trim().min(3).max(60).optional(),
  workStartHour: z.number().int().min(0).max(22).optional(),
  workEndHour: z.number().int().min(2).max(24).optional(),
  minDurationHours: z.number().int().min(1).max(12).optional(),
  maxDurationHours: z.number().int().min(1).max(14).optional(),
  cleaningBufferMinutes: z.number().int().min(0).max(240).optional(),
  holdTtlMinutes: z.number().int().min(2).max(60).optional(),
  weekdayHourlyPrice: z.number().int().min(500).max(100000).optional(),
  weekendHourlyPrice: z.number().int().min(500).max(100000).optional(),
  baseGuestLimit: z.number().int().min(1).max(30).optional(),
  maxGuests: z.number().int().min(1).max(40).optional(),
  extraGuestHourlyPrice: z.number().int().min(0).max(20000).optional(),
});

export const adminPriceOverrideSchema = z.object({
  date: isoDateSchema,
  hourlyPrice: z.number().int().min(500).max(100000),
  label: z.string().trim().min(2).max(80),
});

export const adminAddonCreateSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().min(2).max(300),
  price: z.number().int().min(0).max(100000),
  pricingType: z.enum(['fixed', 'per_hour', 'per_unit']),
  imageUrl: safeImageUrlSchema,
  isActive: z.boolean().optional().default(true),
});

export const adminAddonPatchSchema = adminAddonCreateSchema.partial().extend({
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export const adminMediaPatchSchema = z.object({
  zone: z.enum(['steam', 'chan', 'lounge', 'territory', 'entry']).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  caption: z.string().trim().max(240).optional(),
  aspectRatio: z.enum(['arch', 'portrait', 'landscape']).optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
  isVisible: z.boolean().optional(),
});

export const adminContentCreateSchema = z.object({
  section: z.enum(['included', 'rules']),
  title: z.string().trim().min(2).max(140),
  body: z.string().trim().min(2).max(800),
  isVisible: z.boolean().optional().default(true),
});

export const adminContentPatchSchema = adminContentCreateSchema.partial().extend({
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export const adminSteamPromoPatchSchema = z.object({
  isEnabled: z.boolean().optional(),
  promoCode: z.string().trim().min(2).max(30).optional(),
  discountType: z.enum(['percent', 'fixed']).optional(),
  discountValue: z.number().int().min(1).max(100000).optional(),
  headline: z.string().trim().min(2).max(140).optional(),
  subheadline: z.string().trim().min(2).max(260).optional(),
  imageUrl: safeImageUrlSchema.optional(),
  validUntil: z.string().trim().nullable().optional(),
});
