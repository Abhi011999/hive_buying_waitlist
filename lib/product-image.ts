export function productImage(url: string) {
  return url.startsWith("/products/")
    ? url.replace(/\.(?:png|jpe?g|avif)$/i, ".webp")
    : url;
}
