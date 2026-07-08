import { NextResponse, type NextRequest } from 'next/server';

export const config = { matcher: ['/dashboard/:path*', '/api/:path*'] };

/**
 * The dashboard and the data API are private. Visitors can only send inquiries and orders.
 * Without ADMIN_PASSWORD everything is open in development and closed in production.
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isRead = request.method === 'GET' || request.method === 'HEAD';
  const origin = request.headers.get('origin');
  if (!isRead && origin && getHost(origin) !== request.headers.get('host')) {
    return new NextResponse('Cross-site requests are not allowed.', { status: 403 });
  }

  const password = process.env.ADMIN_PASSWORD;
  const isPublic = pathname === '/api/inquiries' && request.method === 'POST';
  if (isPublic || (!password && process.env.NODE_ENV !== 'production')) {
    return NextResponse.next();
  }
  if (!password) {
    return new NextResponse('Set ADMIN_PASSWORD to open the dashboard.', { status: 503 });
  }

  const expected = `Basic ${encode(`${process.env.ADMIN_USER ?? 'admin'}:${password}`)}`;
  return isEqual(request.headers.get('authorization') ?? '', expected)
    ? NextResponse.next()
    : new NextResponse('Sign in to continue.', {
        status: 401,
        headers: { 'WWW-Authenticate': 'Basic realm="Dashboard", charset="UTF-8"' },
      });
}

function getHost(origin: string) {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

function encode(value: string) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(value)));
}

/** Compares every character, so the response time says nothing about the password. */
function isEqual(received: string, expected: string) {
  let difference = received.length ^ expected.length;
  for (let index = 0; index < expected.length; index += 1) {
    difference |= (received.charCodeAt(index) || 0) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}
