import { NextResponse } from 'next/server';
import {
  buildLoginRedirectPath,
  hasValidAuthToken,
  isDashboardPath,
} from './app/_lib/auth-guard';

export function proxy(request) {
  const token = request.cookies.get('token')?.value;
  const { pathname, search } = request.nextUrl;
  const role = (request.cookies.get('userRole')?.value || '').toLowerCase().replace(/[\s_-]/g, '');
  const isSuperAdmin = ['admin', 'administrator', 'superadmin'].includes(role);
  const isOrganizationAdmin = request.cookies.get('organizationAdmin')?.value === '1';
  const isAuthenticated = hasValidAuthToken(token);

  const redirectToLogin = (targetPathname, targetSearch = '') => {
    const response = NextResponse.redirect(
      new URL(buildLoginRedirectPath(targetPathname, targetSearch), request.url)
    );
    if (token) {
      response.cookies.delete('token');
    }
    return response;
  };

  // Handle email verification redirection
  if (pathname === "/auth/verify-email") {
    const userToken = request.nextUrl.searchParams.get("token");
    if (userToken) return NextResponse.redirect(new URL("/auth/verify-success", request.url));
  }

  // Protect all Dashboard routes when token is missing, malformed, or expired
  if (isDashboardPath(pathname)) {
    if (!isAuthenticated) {
      return redirectToLogin(pathname, search);
    }
  }

  // Protect Admin routes
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!pathname.startsWith('/admin/log-in') && !isAuthenticated) {
      return redirectToLogin(pathname, search);
    }
  }

  // Protect Invoice routes
  if (pathname.startsWith('/invoice/')) {
    if (!isAuthenticated) {
      return redirectToLogin(pathname, search);
    }
  }

  if (isSuperAdmin && (pathname.startsWith('/dashboard/admin/tenants') || pathname.startsWith('/admin/add-new-tenant') || /^\/dashboard\/admin\/properties\/[^/]+/.test(pathname) || pathname.startsWith('/admin/property-details/') || pathname.startsWith('/admin/edit-property/'))) {
    return NextResponse.redirect(new URL('/dashboard/admin', request.url));
  }

  if (role === 'propertyowner' && !isOrganizationAdmin && pathname.startsWith('/dashboard/property-owner') && pathname !== '/dashboard/property-owner/bookings') {
    return NextResponse.redirect(new URL('/dashboard/property-owner/bookings', request.url));
  }

  if (role === 'propertyowner' && !isOrganizationAdmin && (pathname === '/admin/add-new-property' || pathname.startsWith('/property-owner/invite-manager'))) {
    return NextResponse.redirect(new URL('/dashboard/property-owner/bookings', request.url));
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
      '/dashboard',
      '/dashboard/:path*',
      '/auth/verify-email',
      '/invoice/:invoiceId*',
      // '/book-service',
      '/admin/:path*',
      '/property-owner/invite-manager/:path*'
  ],
};
