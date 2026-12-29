/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {},
  // Existing product records and previously shared links use original filenames.
  async rewrites() {
    return ["jpg", "jpeg", "png", "avif"].map((extension) => ({
      source: `/products/:name.${extension}`,
      destination: "/products/:name.webp",
    }));
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
    ],
  },
}

export default nextConfig
