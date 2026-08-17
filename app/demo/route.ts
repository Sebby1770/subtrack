import { NextRequest, NextResponse } from 'next/server';
import { DEMO_COOKIE } from '@/lib/demo';

export async function GET(request: NextRequest) {
  const res = NextResponse.redirect(new URL('/dashboard', request.url));
  res.cookies.set(DEMO_COOKIE, '1', {
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
    sameSite: 'lax',
  });
  return res;
}
