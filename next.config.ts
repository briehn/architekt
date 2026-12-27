import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  headers() {
    return [{
      source: "/:path*",
      headers: [
        // PNG export uses a same-origin stylesheet base to embed fonts. Keep static hydration and inline styles.
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
      ],
    }];
  },
};

export default nextConfig;
