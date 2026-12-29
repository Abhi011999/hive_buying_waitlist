import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import type { User } from "@supabase/supabase-js";

/**
 * Creates a Supabase client - cached per request.
 * Multiple calls within the same request return the same client instance.
 */
export const createClient = cache(async () => {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing user sessions.
          }
        },
      },
    }
  );
});

/**
 * Verified user retrieval, cached per request.
 * Uses React cache() to dedupe multiple calls within the same request.
 */
export const getSessionUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user ?? null;
});

// Verify buyer JWTs with the cached signing key. Admin checks still use a fresh user.
export const getBuyerId = cache(async () => {
  const client = await createClient();
  const { data } = await client.auth.getClaims();
  return data?.claims.sub ?? null;
});
