/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Exporta como site estático: roda em qualquer hospedagem (Vercel, GitHub Pages…)
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
