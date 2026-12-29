import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isIP } from "node:net";
import { Redis } from "@upstash/redis";

async function storeIP(ip: string | undefined, userId: string) {
  if (!ip || !isIP(ip)) return;
  try {
    await Redis.fromEnv({ retry: false }).set(`hive:session-ip:${userId}`, ip, {
      ex: 7 * 86400,
    });
  } catch {
    console.error("Temporary IP storage unavailable");
  }
}

export async function recordLocation(
  headers: Headers,
  userId: string,
  supabase: SupabaseClient,
) {
  if (process.env.VERCEL !== "1") return;
  const ip = headers.get("x-vercel-forwarded-for")?.split(",")[0].trim();
  const country = headers.get("x-vercel-ip-country");
  if (!country || !/^[A-Z]{2}$/.test(country)) return storeIP(ip, userId);
  const encoded = headers.get("x-vercel-ip-city");
  let city = null;
  try {
    city = encoded ? decodeURIComponent(encoded).slice(0, 100) : null;
  } catch {
    // Preserve the country even if the city header was malformed.
  }
  const region = headers.get("x-vercel-ip-country-region")?.slice(0, 8) || null;
  await Promise.all([
    supabase
      .from("hive_recent_locations")
      .upsert({
        user_id: userId,
        country,
        city,
        region,
        seen: new Date().toISOString(),
      })
      .then(({ error }) => {
        if (error) console.error("Location update failed", error.code);
      }),
    storeIP(ip, userId),
  ]);
}
