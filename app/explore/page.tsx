import type { Metadata } from "next";
import Link from "next/link";
import { publicClient } from "@/lib/public-catalogue";
import { ProductDiscovery } from "@/components/product-discovery";
import Header from "@/components/header";
import { Car, Bike, Smartphone, Home as HomeIcon } from "lucide-react";

export const metadata: Metadata = {
  alternates: { canonical: "/explore" },
  title: "Community Buying Platform | Group Buying Company in India",
  description:
    "Buy products with others and pay less. We are a group buying company in India making community buying simple, fun, and affordable.",
};

export const revalidate = 60; // Cache for 60 seconds

const iconMap: Record<string, React.ElementType> = {
  Car: Car,
  Bike: Bike,
  Smartphone: Smartphone,
  Home: HomeIcon,
};

export default async function ExplorePage() {
  const supabase = publicClient();
  const [
    { data: categories, error: categoryError },
    { data: products, error: productError },
  ] = await Promise.all([
    supabase.from("categories").select("*").order("display_order"),
    supabase
      .from("products")
      .select(
        "id,name,slug,brand,image_url,description,target_group_size,discount_label",
      )
      .order("name"),
  ]);
  if (categoryError || productError)
    throw new Error("Unable to load catalogue");
  const ids = (products || []).map((p) => p.id);
  const counts: Record<string, number> = {};
  const closest: Record<string, number> = {};
  const images: Record<
    string,
    { id: string; image_url: string; display_order: number }[]
  > = {};
  if (ids.length) {
    const [countResult, imageResult] = await Promise.all([
      supabase.rpc("hive_product_counts", { product_ids: ids }),
      supabase
        .from("product_images")
        .select("id,product_id,image_url,display_order")
        .in("product_id", ids)
        .order("display_order"),
    ]);
    if (countResult.error || imageResult.error)
      throw new Error("Unable to load products");
    countResult.data?.forEach(
      (row: {
        product_id: string;
        member_count: number;
        closest_count: number;
      }) => {
        counts[row.product_id] = Number(row.member_count);
        closest[row.product_id] = Number(row.closest_count);
      },
    );
    imageResult.data?.forEach((row) => {
      (images[row.product_id] ||= []).push(row);
    });
  }

  return (
    <main className="min-h-screen bg-background pb-20 lg:pb-0">
      <Header />
      <div className="hive-page-enter mx-auto max-w-7xl px-4 pb-12 pt-24 sm:px-6 sm:pb-16 sm:pt-28">
        <div className="mb-8">
          <h1 className="text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">
            Explore Categories
          </h1>
          <p className="mt-2 text-base text-muted-foreground">
            Pick a category to find products and team up with other buyers.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5">
          {categories?.map((cat, index) => {
            const Icon = iconMap[cat.icon || ""] || HomeIcon;
            const isLastOdd = index === (categories?.length || 0) - 1 && (categories?.length || 0) % 2 === 1;

            return (
              <Link
                key={cat.id}
                href={`/explore/${cat.slug}`}
                className={`group flex flex-col items-center gap-2 rounded-[1.25rem] neo-surface p-2.5 sm:p-3 transition-colors hover:border-honey/60 ${isLastOdd ? "max-sm:col-span-2 max-sm:flex-row max-sm:gap-4" : ""}`}>
                {cat.image_url ? (
                  <div className={`relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-accent/10 ${isLastOdd ? "max-sm:w-2/5 max-sm:shrink-0 max-sm:aspect-[16/10]" : ""}`}>
                    <img
                      src={cat.image_url}
                      alt={cat.name}
                      className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
                    />
                  </div>
                ) : (
                  <div className={`flex aspect-[4/3] w-full items-center justify-center rounded-xl bg-accent/20 ${isLastOdd ? "max-sm:w-2/5 max-sm:shrink-0 max-sm:aspect-[16/10]" : ""}`}>
                    <Icon className="h-10 w-10 text-muted-foreground" />
                  </div>
                )}
                <span className="flex min-h-9 items-center justify-center text-center text-sm font-semibold text-foreground/90 sm:text-base">
                  {cat.name}
                </span>
              </Link>
            );
          })}
        </div>
        <h2 className="mb-5 mt-10 text-3xl font-semibold tracking-tight">All products</h2>
        <ProductDiscovery
          products={products || []}
          counts={counts}
          closest={closest}
          images={images}
        />
      </div>
    </main>
  );
}
