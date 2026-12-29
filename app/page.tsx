import type { Metadata } from "next";
import { publicClient } from "@/lib/public-catalogue";
import HomePage from "@/components/home-page";

export const revalidate = 60;
export const metadata: Metadata = {
  alternates: { canonical: "/" },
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
  const supabase = publicClient();
  const { data, error } = await supabase.rpc("hive_public_stats");
  if (error) throw error;
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "HiveBuying",
    url: "https://www.hivebuying.com",
    logo: "https://www.hivebuying.com/hive-logo.webp",
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }}
      />
      <HomePage stats={data || null} />
    </>
  );
}
