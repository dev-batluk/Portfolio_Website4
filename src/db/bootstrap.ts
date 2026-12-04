import { sql, count } from 'drizzle-orm';
import type { PgliteDatabase } from 'drizzle-orm/pglite';
import * as schema from './schema';
import { addDays, todayIso } from '@/lib/dates';

export type AppDb = PgliteDatabase<typeof schema>;

const DDL_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS settings (
    id SERIAL PRIMARY KEY,
    brand_name TEXT NOT NULL DEFAULT 'СМОЛА',
    city TEXT NOT NULL DEFAULT 'Новосибирск',
    address TEXT NOT NULL DEFAULT 'ул. Сосновый бор, 14, корп. 2',
    coordinates_lat DOUBLE PRECISION NOT NULL DEFAULT 55.0694,
    coordinates_lng DOUBLE PRECISION NOT NULL DEFAULT 82.8935,
    contact_phone TEXT NOT NULL DEFAULT '+7 (383) 294-18-40',
    working_hours_label TEXT NOT NULL DEFAULT 'Ежедневно · 09:00–23:00',
    work_start_hour INTEGER NOT NULL DEFAULT 9,
    work_end_hour INTEGER NOT NULL DEFAULT 23,
    min_duration_hours INTEGER NOT NULL DEFAULT 3,
    max_duration_hours INTEGER NOT NULL DEFAULT 8,
    cleaning_buffer_minutes INTEGER NOT NULL DEFAULT 60,
    hold_ttl_minutes INTEGER NOT NULL DEFAULT 10,
    weekday_hourly_price INTEGER NOT NULL DEFAULT 2800,
    weekend_hourly_price INTEGER NOT NULL DEFAULT 3800,
    base_guest_limit INTEGER NOT NULL DEFAULT 6,
    max_guests INTEGER NOT NULL DEFAULT 12,
    extra_guest_hourly_price INTEGER NOT NULL DEFAULT 400,
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS price_overrides (
    id SERIAL PRIMARY KEY,
    date TEXT NOT NULL UNIQUE,
    hourly_price INTEGER NOT NULL,
    label TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS addons (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    price INTEGER NOT NULL,
    pricing_type TEXT NOT NULL DEFAULT 'fixed',
    image_url TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS clients (
    id SERIAL PRIMARY KEY,
    phone TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    start_minute INTEGER NOT NULL,
    end_minute INTEGER NOT NULL,
    buffer_end_minute INTEGER NOT NULL,
    guests_count INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    source TEXT NOT NULL DEFAULT 'web',
    hourly_rate INTEGER NOT NULL,
    base_price_total INTEGER NOT NULL,
    extra_guests_total INTEGER NOT NULL DEFAULT 0,
    addons_total INTEGER NOT NULL DEFAULT 0,
    discount_total INTEGER NOT NULL DEFAULT 0,
    grand_total INTEGER NOT NULL,
    promo_code TEXT,
    addons_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
    comment TEXT NOT NULL DEFAULT '',
    admin_notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS bookings_date_idx ON bookings(date)`,
  `CREATE INDEX IF NOT EXISTS bookings_status_idx ON bookings(status)`,
  `CREATE TABLE IF NOT EXISTS slot_holds (
    id SERIAL PRIMARY KEY,
    session_token TEXT NOT NULL,
    date TEXT NOT NULL,
    start_minute INTEGER NOT NULL,
    end_minute INTEGER NOT NULL,
    buffer_end_minute INTEGER NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS slot_holds_date_idx ON slot_holds(date)`,
  `CREATE TABLE IF NOT EXISTS blocked_slots (
    id SERIAL PRIMARY KEY,
    date TEXT NOT NULL,
    start_minute INTEGER NOT NULL,
    end_minute INTEGER NOT NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS blocked_slots_date_idx ON blocked_slots(date)`,
  `CREATE TABLE IF NOT EXISTS media_items (
    id SERIAL PRIMARY KEY,
    zone TEXT NOT NULL,
    title TEXT NOT NULL,
    caption TEXT NOT NULL,
    image_url TEXT NOT NULL,
    aspect_ratio TEXT NOT NULL DEFAULT 'landscape',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS site_content (
    id SERIAL PRIMARY KEY,
    section TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_visible BOOLEAN NOT NULL DEFAULT TRUE
  )`,
  `CREATE TABLE IF NOT EXISTS steam_promo_config (
    id SERIAL PRIMARY KEY,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    promo_code TEXT NOT NULL DEFAULT 'SMOLA15',
    discount_type TEXT NOT NULL DEFAULT 'percent',
    discount_value INTEGER NOT NULL DEFAULT 15,
    headline TEXT NOT NULL DEFAULT 'Тёплый приём в сосновом бору',
    subheadline TEXT NOT NULL DEFAULT 'Секретная скидка 15% на первое парение и сибирский чан',
    image_url TEXT NOT NULL DEFAULT '/images/promo-steam.webp',
    valid_until TEXT,
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
  )`,
];

export async function runSchemaDdl(db: AppDb): Promise<void> {
  for (const statement of DDL_STATEMENTS) {
    await db.execute(sql.raw(statement));
  }
}

export async function seedDatabase(db: AppDb, force = false): Promise<void> {
  const existing = await db.select({ value: count() }).from(schema.settings);
  const hasSettings = (existing[0]?.value ?? 0) > 0;
  if (hasSettings && !force) return;

  if (force) {
    await db.delete(schema.slotHolds);
    await db.delete(schema.blockedSlots);
    await db.delete(schema.bookings);
    await db.delete(schema.clients);
    await db.delete(schema.priceOverrides);
    await db.delete(schema.addons);
    await db.delete(schema.mediaItems);
    await db.delete(schema.siteContent);
    await db.delete(schema.steamPromoConfig);
    await db.delete(schema.settings);
  }

  const today = todayIso();

  await db.insert(schema.settings).values({
    brandName: 'СМОЛА',
    city: 'Новосибирск',
    address: 'ул. Сосновый бор, 14, корп. 2',
    coordinatesLat: 55.0694,
    coordinatesLng: 82.8935,
    contactPhone: '+7 (383) 294-18-40',
    workingHoursLabel: 'Ежедневно · 09:00–23:00',
    workStartHour: 9,
    workEndHour: 23,
    minDurationHours: 3,
    maxDurationHours: 8,
    cleaningBufferMinutes: 60,
    holdTtlMinutes: 10,
    weekdayHourlyPrice: 2800,
    weekendHourlyPrice: 3800,
    baseGuestLimit: 6,
    maxGuests: 12,
    extraGuestHourlyPrice: 400,
  });

  await db.insert(schema.priceOverrides).values([
    {
      date: addDays(today, 9),
      hourlyPrice: 4500,
      label: 'Особый вечерний тариф',
    },
    {
      date: addDays(today, 28),
      hourlyPrice: 5200,
      label: 'Праздничный тариф',
    },
  ]);

  const insertedAddons = await db
    .insert(schema.addons)
    .values([
      {
        slug: 'siberian-chan',
        title: 'Сибирский чан с пихтой и грейпфрутом',
        description: 'Прогрев воды до +41°C под открытым небом на всё время вашего визита.',
        price: 4500,
        pricingType: 'fixed',
        imageUrl: '/images/addons/chan.webp',
        isActive: true,
        sortOrder: 1,
      },
      {
        slug: 'par-master',
        title: 'Индивидуальное парение с мастером',
        description: 'Часовая авторская программа парения в два захода с контрастным выходом.',
        price: 3900,
        pricingType: 'fixed',
        imageUrl: '/images/addons/master.webp',
        isActive: true,
        sortOrder: 2,
      },
      {
        slug: 'oak-venik',
        title: 'Веник кавказского дуба',
        description: 'Плотный лист с выраженным дубильным ароматом, запаренный к вашему приходу.',
        price: 650,
        pricingType: 'per_unit',
        imageUrl: '/images/addons/oak-venik.webp',
        isActive: true,
        sortOrder: 3,
      },
      {
        slug: 'birch-venik',
        title: 'Берёзовый веник из Алтая',
        description: 'Мягкий шелковистый лист для глубокого прогрева и лёгкого дыхания.',
        price: 550,
        pricingType: 'per_unit',
        imageUrl: '/images/addons/birch-venik.webp',
        isActive: true,
        sortOrder: 4,
      },
      {
        slug: 'aroma-ritual',
        title: 'Арома-ритуал для каменки',
        description: 'Набор натуральных гидролатов пихты, эвкалипта и кедровой живицы.',
        price: 900,
        pricingType: 'fixed',
        imageUrl: '/images/addons/aroma.webp',
        isActive: true,
        sortOrder: 5,
      },
      {
        slug: 'linen-set',
        title: 'Тёплый комплект текстиля',
        description: 'Дополнительный льняной халат, большое банное полотенце и войлочная шапка.',
        price: 600,
        pricingType: 'per_unit',
        imageUrl: '/images/addons/linen.webp',
        isActive: true,
        sortOrder: 6,
      },
    ])
    .returning();

  await db.insert(schema.mediaItems).values([
    {
      zone: 'steam',
      title: 'Подача воды на раскалённые ядра печи',
      caption: 'Закрытая каменка с высокой аккумуляцией тепла для мягкого мелкодисперсного пара',
      imageUrl: '/images/fedor/arch-01.webp',
      aspectRatio: 'landscape',
      sortOrder: 1,
      isVisible: true,
    },
    {
      zone: 'steam',
      title: 'Просторная парная из массива липы',
      caption: 'Двухуровневые полки, термометр, песочные часы и ровное тепло 85–95°C',
      imageUrl: '/images/fedor/fedor-par.webp',
      aspectRatio: 'landscape',
      sortOrder: 2,
      isVisible: true,
    },
    {
      zone: 'steam',
      title: 'Сердце парной — чугунные и каменные ядра',
      caption: 'Печь держит плотный жар без пересушивания воздуха до 5 часов подряд',
      imageUrl: '/images/fedor/arch-03.webp',
      aspectRatio: 'landscape',
      sortOrder: 3,
      isVisible: true,
    },
    {
      zone: 'steam',
      title: 'Свежая пихта под потолком парной',
      caption: 'Натуральный хвойный аромат при каждом заходе в парную',
      imageUrl: '/images/fedor/arch-14.webp',
      aspectRatio: 'landscape',
      sortOrder: 4,
      isVisible: true,
    },
    {
      zone: 'chan',
      title: 'Сибирский банный чан под соснами',
      caption: 'Топится берёзовыми дровами до +41°C в любую погоду',
      imageUrl: '/images/portal-chan.webp',
      aspectRatio: 'landscape',
      sortOrder: 5,
      isVisible: true,
    },
    {
      zone: 'chan',
      title: 'Кедровая купель для контраста',
      caption: 'Бочка из натурального кедра с прохладной водой после парной',
      imageUrl: '/images/fedor/fedor-13.webp',
      aspectRatio: 'landscape',
      sortOrder: 6,
      isVisible: true,
    },
    {
      zone: 'chan',
      title: 'Гидромассажный тёплый бассейн',
      caption: 'Свежая вода и мягкий контраст между заходами в парную',
      imageUrl: '/images/fedor/fedor-04.webp',
      aspectRatio: 'landscape',
      sortOrder: 7,
      isVisible: true,
    },
    {
      zone: 'chan',
      title: 'Хвойно-цитрусовое распаривание',
      caption: 'Пихтовые ветви, апельсин и лимон в тёплой воде перед парением',
      imageUrl: '/images/fedor/fedor-26.webp',
      aspectRatio: 'landscape',
      sortOrder: 8,
      isVisible: true,
    },
    {
      zone: 'lounge',
      title: 'Приватные кабины комнаты отдыха',
      caption: 'Отдельные деревянные кабины с мягкими диванами и плотными шторами',
      imageUrl: '/images/fedor/fedor-15.webp',
      aspectRatio: 'landscape',
      sortOrder: 9,
      isVisible: true,
    },
    {
      zone: 'lounge',
      title: 'Парение на пихтовом настиле',
      caption: 'Авторские программы парения с дубовыми и берёзовыми вениками',
      imageUrl: '/images/fedor/arch-06.webp',
      aspectRatio: 'landscape',
      sortOrder: 10,
      isVisible: true,
    },
    {
      zone: 'lounge',
      title: 'Тихая гостиная у окна в сосновый бор',
      caption: 'Камин на дровах, травяной чай и тёплое дерево без лишней суеты',
      imageUrl: '/images/portal-lounge.webp',
      aspectRatio: 'landscape',
      sortOrder: 11,
      isVisible: true,
    },
    {
      zone: 'territory',
      title: 'Усадьба в Заельцовском бору',
      caption: 'Чёрный сруб с панорамным остеклением и берёзовыми поленницами',
      imageUrl: '/images/portal-facade.webp',
      aspectRatio: 'landscape',
      sortOrder: 12,
      isVisible: true,
    },
    {
      zone: 'territory',
      title: 'Закрытый зимний двор',
      caption: 'Территория без посторонних с мангальной зоной и террасой',
      imageUrl: '/images/gallery/territory-1.webp',
      aspectRatio: 'landscape',
      sortOrder: 13,
      isVisible: true,
    },
    {
      zone: 'entry',
      title: 'Главный вход и сланцевое крыльцо',
      caption: 'Отдельный подъезд со стороны соснового бора, освещён вечером',
      imageUrl: '/images/gallery/entry-2.webp',
      aspectRatio: 'landscape',
      sortOrder: 14,
      isVisible: true,
    },
    {
      zone: 'entry',
      title: 'Закрытая парковка у ворот',
      caption: '4 машиноместа под видеонаблюдением прямо у входа в усадьбу',
      imageUrl: '/images/gallery/entry-1.webp',
      aspectRatio: 'portrait',
      sortOrder: 15,
      isVisible: true,
    },
  ]);

  await db.insert(schema.siteContent).values([
    {
      section: 'included',
      title: 'Закрытая территория только для вашей компании',
      body: 'Никаких соседних залов и посторонних гостей — вся усадьба, двор и терраса полностью в вашем распоряжении.',
      sortOrder: 1,
      isVisible: true,
    },
    {
      section: 'included',
      title: 'Берёзовые дрова и мягкий пар к вашему приезду',
      body: 'Мы начинаем топить печь за 3 часа до визита, чтобы температура в парной держалась на уровне 85–95°C.',
      sortOrder: 2,
      isVisible: true,
    },
    {
      section: 'included',
      title: 'Алтайский травяной чай и мёд',
      body: 'Заваренный чайник с чабрецом, липой и шиповником, родниковая вода и таёжный мёд уже ждут в гостиной.',
      sortOrder: 3,
      isVisible: true,
    },
    {
      section: 'included',
      title: 'Текстиль и банные принадлежности',
      body: 'Для каждого гостя включены простыня, махровое полотенце, войлочная шапка, тапочки и натуральное мыло.',
      sortOrder: 4,
      isVisible: true,
    },
    {
      section: 'included',
      title: 'Камин, акустика и мангальная зона',
      body: 'Дровяной камин в гостиной, беспроводная акустика, посуда и решётка на закрытом дворе с очагом.',
      sortOrder: 5,
      isVisible: true,
    },
    {
      section: 'included',
      title: 'Охраняемая парковка на 4 автомобиля',
      body: 'Удобный асфальтированный подъезд через Заельцовский бор и тёплое крыльцо прямо у входа.',
      sortOrder: 6,
      isVisible: true,
    },
    {
      section: 'rules',
      title: 'Минимальное время и технический перерыв',
      body: 'Минимальная бронь — 3 часа. После каждого визита мы закладываем 60 минут на проветривание, смену воды, дезинфекцию и дотопку печи.',
      sortOrder: 1,
      isVisible: true,
    },
    {
      section: 'rules',
      title: 'Количество гостей и доплата',
      body: 'В базовый тариф включено комфортное размещение до 6 человек. При компании от 7 до 12 гостей действует доплата 400 ₽/час за каждого дополнительного гостя.',
      sortOrder: 2,
      isVisible: true,
    },
    {
      section: 'rules',
      title: 'Можно ли со своими вениками и едой?',
      body: 'Да, вы можете принести свою еду и напитки — в гостиной есть вся необходимая посуда. Свои веники допускаются, кроме хвойных (чтобы не оставлять смолу на полках); свежие дубовые и берёзовые веники всегда есть у нас.',
      sortOrder: 3,
      isVisible: true,
    },
    {
      section: 'rules',
      title: 'Как подтверждается запись и оплата',
      body: 'После оформления заявки на сайте администратор связывается с вами в течение 15 минут для подтверждения. Оплата производится по факту визита картой или наличными; отмена или перенос бесплатны за 24 часа.',
      sortOrder: 4,
      isVisible: true,
    },
    {
      section: 'rules',
      title: 'Тишина, курение и безопасность',
      body: 'Мы находимся в сосновом бору: на улице просим соблюдать спокойный уровень громкости после 22:00. Курение внутри сруба и использование масел на камнях (кроме наших гидролатов) запрещены.',
      sortOrder: 5,
      isVisible: true,
    },
  ]);

  await db.insert(schema.steamPromoConfig).values({
    isEnabled: true,
    promoCode: 'SMOLA15',
    discountType: 'percent',
    discountValue: 15,
    headline: 'Первый жар со скидкой 15%',
    subheadline: 'Секретный промокод действует на любую бронь от 3 часов в будни и выходные.',
    imageUrl: '/images/promo-steam.webp',
    validUntil: addDays(today, 45),
  });

  const seededClients = await db
    .insert(schema.clients)
    .values([
      {
        phone: '+79134501288',
        name: 'Артём Волков',
        notes: 'Любит погорячее (95°C), заказывает два дубовых веника заранее.',
      },
      {
        phone: '+79039224110',
        name: 'Екатерина Соколова',
        notes: 'Приезжают семейной компанией, берут сибирский чан с грейпфрутом.',
      },
      {
        phone: '+79231187405',
        name: 'Дмитрий Морозов',
        notes: 'Предпочитает вечерние слоты по пятницам и парение с мастером.',
      },
      {
        phone: '+79137742031',
        name: 'Анна Чернова',
        notes: 'Просила звонить за 30 минут до готовности чана.',
      },
      {
        phone: '+79529016642',
        name: 'Максим Лебедев',
        notes: '',
      },
      {
        phone: '+79133058819',
        name: 'Ольга Громова',
        notes: 'Аллергия на эвкалипт, использовать только пихту.',
      },
    ])
    .returning();

  const chanAddon = insertedAddons.find((a) => a.slug === 'siberian-chan');
  const oakAddon = insertedAddons.find((a) => a.slug === 'oak-venik');
  const masterAddon = insertedAddons.find((a) => a.slug === 'par-master');

  const c0 = seededClients[0]!;
  const c1 = seededClients[1]!;
  const c2 = seededClients[2]!;
  const c3 = seededClients[3]!;
  const c4 = seededClients[4]!;
  const c5 = seededClients[5]!;

  await db.insert(schema.bookings).values([
    {
      code: 'SM-4790',
      clientId: c0.id,
      date: addDays(today, -4),
      startMinute: 18 * 60,
      endMinute: 21 * 60,
      bufferEndMinute: 22 * 60,
      guestsCount: 5,
      status: 'completed',
      source: 'web',
      hourlyRate: 2800,
      basePriceTotal: 8400,
      extraGuestsTotal: 0,
      addonsTotal: 1300,
      discountTotal: 0,
      grandTotal: 9700,
      promoCode: null,
      addonsSnapshot: oakAddon
        ? [
            {
              addonId: oakAddon.id,
              title: oakAddon.title,
              price: oakAddon.price,
              pricingType: oakAddon.pricingType,
              quantity: 2,
              lineTotal: 1300,
            },
          ]
        : [],
      comment: 'Пожалуйста, протопите к 18:00.',
      adminNotes: 'Оплата картой на месте.',
    },
    {
      code: 'SM-4798',
      clientId: c1.id,
      date: addDays(today, -2),
      startMinute: 15 * 60,
      endMinute: 19 * 60,
      bufferEndMinute: 20 * 60,
      guestsCount: 8,
      status: 'completed',
      source: 'admin_manual',
      hourlyRate: 3800,
      basePriceTotal: 15200,
      extraGuestsTotal: 3200,
      addonsTotal: 4500,
      discountTotal: 0,
      grandTotal: 22900,
      promoCode: null,
      addonsSnapshot: chanAddon
        ? [
            {
              addonId: chanAddon.id,
              title: chanAddon.title,
              price: chanAddon.price,
              pricingType: chanAddon.pricingType,
              quantity: 1,
              lineTotal: 4500,
            },
          ]
        : [],
      comment: 'День рождения',
      adminNotes: 'Всё прошло отлично.',
    },
    {
      code: 'SM-4804',
      clientId: c2.id,
      date: addDays(today, -1),
      startMinute: 19 * 60,
      endMinute: 22 * 60,
      bufferEndMinute: 23 * 60,
      guestsCount: 4,
      status: 'completed',
      source: 'web',
      hourlyRate: 2800,
      basePriceTotal: 8400,
      extraGuestsTotal: 0,
      addonsTotal: 3900,
      discountTotal: 0,
      grandTotal: 12300,
      promoCode: null,
      addonsSnapshot: masterAddon
        ? [
            {
              addonId: masterAddon.id,
              title: masterAddon.title,
              price: masterAddon.price,
              pricingType: masterAddon.pricingType,
              quantity: 1,
              lineTotal: 3900,
            },
          ]
        : [],
      comment: '',
      adminNotes: '',
    },
    {
      code: 'SM-4811',
      clientId: c0.id,
      date: today,
      startMinute: 10 * 60,
      endMinute: 13 * 60,
      bufferEndMinute: 14 * 60,
      guestsCount: 4,
      status: 'confirmed',
      source: 'admin_manual',
      hourlyRate: 2800,
      basePriceTotal: 8400,
      extraGuestsTotal: 0,
      addonsTotal: 650,
      discountTotal: 0,
      grandTotal: 9050,
      promoCode: null,
      addonsSnapshot: oakAddon
        ? [
            {
              addonId: oakAddon.id,
              title: oakAddon.title,
              price: oakAddon.price,
              pricingType: oakAddon.pricingType,
              quantity: 1,
              lineTotal: 650,
            },
          ]
        : [],
      comment: 'Утренний пар.',
      adminNotes: 'Подтверждено по телефону.',
    },
    {
      code: 'SM-4816',
      clientId: c3.id,
      date: today,
      startMinute: 18 * 60,
      endMinute: 21 * 60,
      bufferEndMinute: 22 * 60,
      guestsCount: 7,
      status: 'pending',
      source: 'web',
      hourlyRate: 2800,
      basePriceTotal: 8400,
      extraGuestsTotal: 1200,
      addonsTotal: 4500,
      discountTotal: 2115,
      grandTotal: 11985,
      promoCode: 'SMOLA15',
      addonsSnapshot: chanAddon
        ? [
            {
              addonId: chanAddon.id,
              title: chanAddon.title,
              price: chanAddon.price,
              pricingType: chanAddon.pricingType,
              quantity: 1,
              lineTotal: 4500,
            },
          ]
        : [],
      comment: 'Нужен тёплый чан к 18:30, пожалуйста.',
      adminNotes: '',
    },
    {
      code: 'SM-4819',
      clientId: c4.id,
      date: addDays(today, 1),
      startMinute: 16 * 60,
      endMinute: 20 * 60,
      bufferEndMinute: 21 * 60,
      guestsCount: 6,
      status: 'confirmed',
      source: 'web',
      hourlyRate: 2800,
      basePriceTotal: 11200,
      extraGuestsTotal: 0,
      addonsTotal: 4500,
      discountTotal: 0,
      grandTotal: 15700,
      promoCode: null,
      addonsSnapshot: chanAddon
        ? [
            {
              addonId: chanAddon.id,
              title: chanAddon.title,
              price: chanAddon.price,
              pricingType: chanAddon.pricingType,
              quantity: 1,
              lineTotal: 4500,
            },
          ]
        : [],
      comment: '',
      adminNotes: '',
    },
    {
      code: 'SM-4822',
      clientId: c5.id,
      date: addDays(today, 2),
      startMinute: 14 * 60,
      endMinute: 17 * 60,
      bufferEndMinute: 18 * 60,
      guestsCount: 5,
      status: 'pending',
      source: 'web',
      hourlyRate: 2800,
      basePriceTotal: 8400,
      extraGuestsTotal: 0,
      addonsTotal: 3900,
      discountTotal: 1845,
      grandTotal: 10455,
      promoCode: 'SMOLA15',
      addonsSnapshot: masterAddon
        ? [
            {
              addonId: masterAddon.id,
              title: masterAddon.title,
              price: masterAddon.price,
              pricingType: masterAddon.pricingType,
              quantity: 1,
              lineTotal: 3900,
            },
          ]
        : [],
      comment: 'Подскажите, можно ли приехать за 10 минут до начала?',
      adminNotes: '',
    },
    {
      code: 'SM-4825',
      clientId: c1.id,
      date: addDays(today, 4),
      startMinute: 17 * 60,
      endMinute: 21 * 60,
      bufferEndMinute: 22 * 60,
      guestsCount: 9,
      status: 'confirmed',
      source: 'web',
      hourlyRate: 3800,
      basePriceTotal: 15200,
      extraGuestsTotal: 4800,
      addonsTotal: 4500,
      discountTotal: 0,
      grandTotal: 24500,
      promoCode: null,
      addonsSnapshot: chanAddon
        ? [
            {
              addonId: chanAddon.id,
              title: chanAddon.title,
              price: chanAddon.price,
              pricingType: chanAddon.pricingType,
              quantity: 1,
              lineTotal: 4500,
            },
          ]
        : [],
      comment: 'Встреча с друзьями.',
      adminNotes: '',
    },
  ]);

  await db.insert(schema.blockedSlots).values({
    date: addDays(today, 1),
    startMinute: 9 * 60,
    endMinute: 12 * 60,
    reason: 'Плановая переборка камней в каменке',
  });
}
