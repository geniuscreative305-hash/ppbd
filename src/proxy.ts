import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  SANTRI_COOKIE_NAME,
  verifyAdminToken,
  verifySantriToken,
} from "@/lib/auth";

const SUPER_ADMIN_ONLY_PATHS = [
  "/admin/asrama",
  "/admin/tahun-ajaran",
  "/admin/pengumuman",
  "/admin/cms",
  "/admin/users",
  "/admin/audit-log",
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const session = token ? await verifyAdminToken(token) : null;

    if (pathname === "/admin/login") {
      if (session) {
        return NextResponse.redirect(new URL("/admin/dashboard", request.url));
      }
      return NextResponse.next();
    }

    if (!session) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    const isSuperAdminRoute = SUPER_ADMIN_ONLY_PATHS.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

    if (isSuperAdminRoute && session.role !== "SUPER_ADMIN") {
      return NextResponse.redirect(
        new URL("/admin/dashboard?error=forbidden", request.url)
      );
    }

    return NextResponse.next();
  }

  if (pathname.startsWith("/portal/dashboard")) {
    const token = request.cookies.get(SANTRI_COOKIE_NAME)?.value;
    const session = token ? await verifySantriToken(token) : null;

    if (!session) {
      return NextResponse.redirect(new URL("/portal", request.url));
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/portal/dashboard/:path*"],
};

