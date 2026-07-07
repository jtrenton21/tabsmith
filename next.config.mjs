/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // jsdom pulls in optional native-ish deps we don't need on the server bundle.
  experimental: {
    serverComponentsExternalPackages: ["jsdom", "@mozilla/readability"],
  },
};

export default nextConfig;
