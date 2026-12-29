import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Only run middleware on protected routes
    "/groups/:path*",
    "/profile/:path*",
    "/admin/:path*",
    "/notifications/:path*",
  ],
};
