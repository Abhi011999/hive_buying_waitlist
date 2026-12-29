import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import HomePage from "@/components/home-page";

export const metadata: Metadata = {
  title: "Best Group Buying Company in India | Smart Community Buying",
  description:
    "Join a trusted group buying company in India. Our community buying platform helps people purchase together, save money, and get better deals.",
  keywords: [
    "group buying company in India",
    "community buying platform",
    "smart community buying",
    "save more with group buying",
    "trusted group buying platform",
  ],
};

export default async function Page() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("hive_public_stats");
  return <HomePage stats={data || null} />;
}
