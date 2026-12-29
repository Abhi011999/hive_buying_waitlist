"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import { ProductCard } from "@/components/product-card";
type Product = {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  image_url: string | null;
  description: string | null;
  target_group_size: number;
  discount_label: string | null;
};
type Image = { id: string; image_url: string; display_order: number };
export function ProductDiscovery({
  products,
  counts,
  closest,
  images,
}: {
  products: Product[];
  counts: Record<string, number>;
  closest: Record<string, number>;
  images: Record<string, Image[]>;
}) {
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("");
  const [sort, setSort] = useState("popular");
  const brands = [
    ...new Set(products.map((p) => p.brand).filter((b): b is string => !!b)),
  ].sort();
  const visible = products
    .filter(
      (p) =>
        (!query ||
          `${p.name} ${p.brand || ""} ${p.description || ""}`
            .toLowerCase()
            .includes(query.toLowerCase())) &&
        (!brand || p.brand === brand),
    )
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "closest"
          ? (closest[b.id] || 0) / Math.max(1, b.target_group_size) -
            (closest[a.id] || 0) / Math.max(1, a.target_group_size)
          : (counts[b.id] || 0) - (counts[a.id] || 0),
    );
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-2">
        <div className="flex min-w-48 flex-1 items-center gap-2 rounded-xl border bg-card px-3">
          <Search size={18} className="text-foreground/50" />
          <input
            aria-label="Search products"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products"
            className="w-full bg-transparent py-3 text-sm outline-none"
          />
        </div>
        <select
          aria-label="Brand"
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          className="rounded-xl border bg-card px-3 text-sm">
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-xl border bg-card px-3 text-sm">
          <option value="popular">Most joined</option>
          <option value="closest">Closest to target</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>
      <p className="mb-3 text-xs text-foreground/60">
        {visible.length} products
      </p>
      <div className="space-y-4">
        {visible.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            memberCount={counts[p.id] || 0}
            images={images[p.id] || []}
          />
        ))}
        {!visible.length && (
          <div className="rounded-2xl border border-dashed p-10 text-center text-foreground/60">
            No matching products.
          </div>
        )}
      </div>
    </>
  );
}
