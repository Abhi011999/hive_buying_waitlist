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
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <div className="neo-inset flex min-h-11 min-w-0 col-span-2 flex-1 basis-full items-center gap-2 rounded-xl px-3 sm:basis-auto">
          <Search size={18} className="text-muted-foreground" />
          <input
            aria-label="Search products"
            name="search"
            type="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products…"
            className="w-full min-w-0 bg-transparent py-3 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
          />
        </div>
        <select
          aria-label="Brand"
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          className="neo-control min-h-11 min-w-0 max-w-full rounded-xl px-3 text-sm">
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select
          aria-label="Sort"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="neo-control min-h-11 min-w-0 max-w-full rounded-xl px-3 text-sm">
          <option value="popular">Most joined</option>
          <option value="closest">Closest to target</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>
      <p className="mb-3 text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {visible.length} products
      </p>
      <div className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((p) => (
          <ProductCard
            key={p.id}
            product={p}
            memberCount={counts[p.id] || 0}
            images={images[p.id] || []}
          />
        ))}
        {!visible.length && (
          <div className="neo-inset col-span-full rounded-[1.5rem] p-10 text-center text-muted-foreground">
            No matching products. Try a different search or brand.
          </div>
        )}
      </div>
    </>
  );
}
