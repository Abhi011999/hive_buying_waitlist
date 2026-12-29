import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";

export const site = "https://www.hivebuying.com";

// Only anonymous catalogue data is eligible for the shared Next.js cache.
export const publicClient = cache(() =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: (url, init) =>
          fetch(url, {
            ...init,
            next: { revalidate: 60, tags: ["catalogue"] },
          }),
      },
    },
  ),
);

export const getProduct = cache(async (id: string) => {
  const { data, error } = await publicClient()
    .from("products")
    .select(
      "id,name,brand,description,image_url,discount_label,target_group_size,categories(id,name,slug)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error && error.code !== "22P02") throw error;
  return data;
});

export const getCategory = cache(async (slug: string) => {
  const { data, error } = await publicClient()
    .from("categories")
    .select("id,name,slug")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data;
});
