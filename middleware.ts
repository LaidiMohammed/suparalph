import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, locales } from "./lib/i18n/dictionaries";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/") {
    const cookieLang = req.cookies.get("suparalph_lang")?.value;
    const accept = (req.headers.get("accept-language") ?? "").toLowerCase();
    const lang = cookieLang ?? (accept.startsWith("en") ? "en" : defaultLocale);
    return NextResponse.redirect(new URL(`/${lang}`, req.url));
  }

  const firstSegment = pathname.split("/")[1];
  if (!(locales as readonly string[]).includes(firstSegment)) {
    return NextResponse.redirect(new URL(`/${defaultLocale}${pathname}`, req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|_next/data|favicon.ico|icon.svg|.*\\..*).*)"],
};
