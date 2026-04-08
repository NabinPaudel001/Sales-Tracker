import { withAuth } from 'next-auth/middleware';
import { NextRequest, NextResponse } from 'next/server';

export const middleware = withAuth(
  function onSuccess(req) {
    // User is authenticated
    const token = req.nextauth.token;
    const pathname = req.nextUrl.pathname;

    // Allow access to auth pages
    if (pathname.startsWith('/auth/')) {
      return NextResponse.next();
    }

    // Check status for protected routes
    if (pathname.startsWith('/dashboard') || pathname.startsWith('/upload')) {
      if (token?.status !== 'approved') {
        return NextResponse.redirect(new URL('/auth/pending', req.url));
      }
    }

    // Check role for admin routes
    if (pathname.startsWith('/admin')) {
      if (token?.role !== 'admin') {
        return NextResponse.redirect(new URL('/dashboard', req.url));
      }
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }) => {
        // Allow access to home and auth pages for unauthenticated users
        return !!token;
      },
    },
    pages: {
      signIn: '/auth/signin',
    },
  }
);

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/upload/:path*',
    '/admin/:path*',
  ],
};
