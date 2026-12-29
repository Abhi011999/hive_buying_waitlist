import type { MetadataRoute } from "next";
import { blogPosts } from "@/lib/blog-posts";
import { publicClient, site } from "@/lib/public-catalogue";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const api = publicClient();
  const [categories, products] = await Promise.all([
    api.from("categories").select("slug"),
    api.from("products").select("id"),
  ]);
  if (categories.error || products.error)
    throw new Error("Catalogue unavailable");
  return [
    ...["", "/blog", "/faqs", "/privacy", "/support", "/explore"].map(
      (path) => ({ url: site + path }),
    ),
    ...blogPosts.map((post) => ({
      url: site + "/blog/" + post.slug,
      lastModified: post.date,
    })),
    ...categories.data.map((row) => ({
      url: site + "/explore/" + encodeURIComponent(row.slug),
    })),
    ...products.data.map((row) => ({ url: site + "/groups/" + row.id })),
  ];
}
