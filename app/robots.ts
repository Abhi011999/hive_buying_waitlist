import type { MetadataRoute } from "next";
import { site } from "@/lib/public-catalogue";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/auth/", "/admin"],
    },
    sitemap: site + "/sitemap.xml",
  };
}
