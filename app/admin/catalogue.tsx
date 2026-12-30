"use client";
import { productImage } from "@/lib/product-image";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Pencil, Package, ChevronRight, ArrowLeft } from "lucide-react";
import type { Group } from "./dashboard";
import { CompactGroupList } from "./group-list";
type Product = {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  description: string | null;
  image_url: string | null;
  category_id: string;
  subcategory_id: string | null;
  target_group_size: number;
};
type Catalogue = {
  products: Product[];
  categories: { id: string; name: string }[];
  subcategories: { id: string; name: string; category_id: string }[];
};
const blank: Product = {
  id: "",
  name: "",
  slug: "",
  brand: "",
  description: "",
  image_url: "",
  category_id: "",
  subcategory_id: null,
  target_group_size: 10,
};
export function AdminCatalogue({
  onChange,
  groups,
  onOpen,
}: {
  onChange: () => void;
  groups: Group[];
  onOpen: (group: Group) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const recent = [...groups].sort(
    (a, b) => Date.parse(b.created_at || "") - Date.parse(a.created_at || ""),
  );
  const [data, setData] = useState<Catalogue | null>(null);
  const [query, setQuery] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const selectedProduct = data?.products.find((p) => p.id === selected);
  const selectedGroups = recent.filter((g) => g.product_id === selected);
  async function load() {
    try {
      const res = await fetch("/api/admin?catalogue=1");
      if (!res.ok) throw new Error();
      setData(await res.json());
      setError(false);
    } catch {
      setError(true);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "saveProduct", product }),
      });
      if (!res.ok) throw new Error();
      setProduct(null);
      toast.success("Product saved");
      await load();
      onChange();
    } catch {
      toast.error("Could not save product. Check the product details.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="neo-surface rounded-[1.5rem] p-5">
      <div className="mb-5 flex flex-wrap justify-between gap-3">
        <div>
          <h2 className="font-semibold">Product catalogue</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Manage product information and group targets.
          </p>
        </div>
        <Button
          onClick={() =>
            setProduct({ ...blank, category_id: data?.categories[0]?.id || "" })
          }
          disabled={!data}>
          <Plus size={16} className="mr-2" />
          Add product
        </Button>
      </div>
      {selectedProduct ? (
        <section className="space-y-4">
          <button
            onClick={() => setSelected(null)}
            className="flex items-center gap-2 text-sm text-honey-ink">
            <ArrowLeft size={16} /> All products
          </button>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xl font-semibold">{selectedProduct.name}</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setProduct(selectedProduct)}>
              <Pencil size={15} /> Edit
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              ["Groups", selectedGroups.length],
              [
                "Current buyers",
                selectedGroups.reduce((sum, g) => sum + g.member_count, 0),
              ],
              [
                "Messages",
                selectedGroups.reduce((sum, g) => sum + g.messages, 0),
              ],
            ].map(([title, count]) => (
              <div key={title} className="neo-control rounded-xl p-3">
                <p className="text-xs text-muted-foreground">{title}</p>
                <p className="mt-1 text-2xl font-semibold">{count}</p>
              </div>
            ))}
          </div>
          <CompactGroupList groups={selectedGroups} onOpen={onOpen} />
        </section>
      ) : (
        <>
          <section className="mb-7">
            <h3 className="mb-3 font-semibold">Recently created groups</h3>
            <CompactGroupList groups={recent.slice(0, 5)} onOpen={onOpen} />
          </section>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold">All products</h3>
            <span className="text-xs text-muted-foreground">
              {data?.products.length ?? 0} products
            </span>
          </div>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search catalogue products"
            placeholder="Search products"
            className="mb-4 max-w-sm"
          />
          {error && (
            <button onClick={load}>Could not load catalogue. Retry.</button>
          )}
          {!data && !error && (
            <p className="py-8 text-center text-muted-foreground">
              Loading products…
            </p>
          )}
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {data?.products
              .filter((p) =>
                `${p.name} ${p.brand}`
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((p) => {
                const productGroups = groups.filter(
                  (g) => g.product_id === p.id,
                );
                return (
                  <div
                    key={p.id}
                    className="neo-control flex items-center gap-3 rounded-xl p-3">
                    <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary/60">
                      {p.image_url ? (
                        <img
                          loading="lazy"
                          decoding="async"
                          src={productImage(p.image_url)}
                          alt=""
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <Package size={23} />
                      )}
                    </div>
                    <button
                      className="min-w-0 flex-1 text-left"
                      onClick={() => setSelected(p.id)}>
                      <p className="flex items-center gap-1 text-sm font-semibold">
                        {p.name}
                        <ChevronRight size={14} className="text-honey-ink" />
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {data.categories.find((c) => c.id === p.category_id)
                          ?.name || "Product"}{" "}
                        · Target {p.target_group_size}
                      </p>
                      <p className="mt-1 text-xs text-honey-ink">
                        {productGroups.length} groups ·{" "}
                        {productGroups.reduce((sum, g) => sum + g.messages, 0)}{" "}
                        messages
                      </p>
                    </button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Edit ${p.name}`}
                      onClick={() => setProduct(p)}>
                      <Pencil size={16} />
                    </Button>
                  </div>
                );
              })}
          </div>
        </>
      )}
      <Dialog
        open={!!product}
        onOpenChange={(open) => {
          if (!open) setProduct(null);
        }}>
        <DialogContent className="max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>
              {product?.id ? "Edit product" : "Add product"}
            </DialogTitle>
            <DialogDescription>
              Product details appear in Explore.
            </DialogDescription>
          </DialogHeader>
          {product && (
            <form onSubmit={save} className="space-y-3">
              <div>
                <Label htmlFor="product-name">Name</Label>
                <Input
                  id="product-name"
                  required
                  value={product.name}
                  onChange={(e) =>
                    setProduct({
                      ...product,
                      name: e.target.value,
                      slug: product.id
                        ? product.slug
                        : e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/^-|-$/g, ""),
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="product-slug">Slug</Label>
                <Input
                  id="product-slug"
                  required
                  value={product.slug}
                  onChange={(e) =>
                    setProduct({ ...product, slug: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="product-brand">Brand</Label>
                <Input
                  id="product-brand"
                  value={product.brand || ""}
                  onChange={(e) =>
                    setProduct({ ...product, brand: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="product-category">Category</Label>
                <select
                  id="product-category"
                  required
                  className="neo-inset mt-1 min-h-11 w-full rounded-xl px-3 py-2 text-sm"
                  value={product.category_id}
                  onChange={(e) =>
                    setProduct({
                      ...product,
                      category_id: e.target.value,
                      subcategory_id: null,
                    })
                  }>
                  <option value="">Select a category</option>
                  {data?.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="product-subcategory">Subcategory</Label>
                <select
                  id="product-subcategory"
                  className="neo-inset mt-1 min-h-11 w-full rounded-xl px-3 py-2 text-sm"
                  value={product.subcategory_id || ""}
                  onChange={(e) =>
                    setProduct({
                      ...product,
                      subcategory_id: e.target.value || null,
                    })
                  }>
                  <option value="">None</option>
                  {data?.subcategories
                    .filter((c) => c.category_id === product.category_id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <Label htmlFor="product-target">Group target</Label>
                <Input
                  id="product-target"
                  type="number"
                  required
                  min={1}
                  max={100000}
                  value={product.target_group_size}
                  onChange={(e) =>
                    setProduct({
                      ...product,
                      target_group_size: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="product-image">Image URL</Label>
                <Input
                  id="product-image"
                  value={product.image_url || ""}
                  onChange={(e) =>
                    setProduct({ ...product, image_url: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="product-description">Description</Label>
                <textarea
                  id="product-description"
                  className="neo-inset mt-1 min-h-11 w-full rounded-xl px-3 py-2 text-sm"
                  rows={3}
                  value={product.description || ""}
                  onChange={(e) =>
                    setProduct({ ...product, description: e.target.value })
                  }
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full">
                {saving ? "Saving…" : "Save product"}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
