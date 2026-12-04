import { NextResponse } from 'next/server';
import { getAdminSession, type AdminSessionPayload } from './auth';

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function fail(code: string, message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { success: false, error: { code, message, ...(details ? { details } : {}) } },
    { status }
  );
}

export async function requireAdminOrFail(): Promise<
  { session: AdminSessionPayload } | { response: NextResponse }
> {
  const session = await getAdminSession();
  if (!session) {
    return { response: fail('UNAUTHORIZED', 'Требуется авторизация администратора.', 401) };
  }
  return { session };
}
