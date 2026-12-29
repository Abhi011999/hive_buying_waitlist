import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Only run middleware on protected routes
    "/groups/:path*",
    "/profile/:path*",
    "/api/groups/:path*",
    "/admin/:path*",
    "/api/admin/:path*",
    "/notifications/:path*",
    "/api/session",
  ],
};
