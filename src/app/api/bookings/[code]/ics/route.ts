import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { getAppSettings } from '@/lib/data-queries';
import { generateIcs } from '@/lib/dates';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const normalizedCode = code.trim().toUpperCase();
  if (!/^[A-Z]{2}-\d{3,6}$/.test(normalizedCode)) {
    return NextResponse.json({ error: 'Invalid booking code' }, { status: 400 });
  }

  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.bookings)
    .where(eq(schema.bookings.code, normalizedCode))
    .limit(1);

  const booking = rows[0];
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  const settings = await getAppSettings();
  const icsContent = generateIcs({
    code: booking.code,
    date: booking.date,
    startMinute: booking.startMinute,
    endMinute: booking.endMinute,
    brandName: settings.brandName,
    address: `${settings.city}, ${settings.address}`,
    contactPhone: settings.contactPhone,
    guestsCount: booking.guestsCount,
    grandTotal: booking.grandTotal,
  });

  const safeFilename = booking.code.replace(/[^A-Z0-9-]/gi, '');

  return new NextResponse(icsContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="smola-${safeFilename}.ics"`,
    },
  });
}
