import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // The two invoice templates were merged into one with a style choice.
    return [
      { source: "/templates/invoice-freelancer", destination: "/templates/invoice", permanent: true },
      { source: "/templates/invoice-business", destination: "/templates/invoice", permanent: true },
    ];
  },
};

export default nextConfig;
