import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(
    "x-tripura-tourism-lang",
    request.nextUrl.searchParams.get("lang") === "bn" ? "bn" : "en",
  );
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: "/tourism" };
