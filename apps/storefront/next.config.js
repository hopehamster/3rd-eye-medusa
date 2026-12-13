const checkEnvVariables = require("./check-env-variables")
const { withSentryConfig } = require("@sentry/nextjs/config")

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  // Include the canon markdown guides in the server bundle so the
  // /guides/[slug] pages can read them at runtime on Vercel.
  outputFileTracingIncludes: {
    "/[countryCode]/(main)/guides/[slug]": ["./canon/**/*"],
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  // Product Markdown (#180): `[handle].md` and `Accept: text/markdown`
  // requests serve the Markdown route at /products/[handle]/markdown.
  // The country-prefixed sources cover the real product URLs
  // (/{countryCode}/products/[handle]); the top-level sources cover the
  // route's own path shape. Rewrites only — no headers are added here.
  async rewrites() {
    return [
      {
        source: "/products/:handle.md",
        destination: "/products/:handle/markdown",
      },
      {
        source: "/:countryCode/products/:handle.md",
        destination: "/products/:handle/markdown",
      },
      {
        source: "/products/:handle",
        has: [
          {
            type: "header",
            key: "accept",
            value: "(?<accept>.*text/markdown.*)",
          },
        ],
        destination: "/products/:handle/markdown",
      },
      {
        source: "/:countryCode/products/:handle",
        has: [
          {
            type: "header",
            key: "accept",
            value: "(?<accept>.*text/markdown.*)",
          },
        ],
        destination: "/products/:handle/markdown",
      },
    ]
  },
  // Type errors FAIL the build. This gate was previously off, which meant
  // "the build passed" said nothing about whether the code was type-correct.
  typescript: {
    ignoreBuildErrors: false,
  },
  // ESLint does NOT gate the build: the rule set here (react/no-unescaped-
  // entities, no-explicit-any, ban-ts-comment) is stylistic and would block
  // deploys over formatting. Lint runs as its own command: `pnpm lint`.
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        // The shop's own rehosted product photos. Medusa stores these as
        // absolute URLs on the storefront domain, so without this pattern
        // the optimizer returned HTTP 400 for files that exist in
        // public/products/ (the broken hero in the 2026-12-12 audit).
        protocol: "https",
        hostname: "3rdeyesupply.com",
        pathname: "/products/**",
      },
      {
        // Supplier (CJ Dropshipping) product photos. Most catalog images
        // are served from this host; without the pattern the optimizer
        // rejects them, which is why the flag above was on (#342).
        protocol: "https",
        hostname: "cf.cjdropshipping.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.amazonaws.com",
      },
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https",
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
    ],
  },
}

// Sentry: error monitoring only (basic scope). Source-map upload is skipped
// unless SENTRY_AUTH_TOKEN + org/project are configured; runtime error
// capture works from the DSN env vars alone.
module.exports = withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG || "702-ai-services",
  project: process.env.SENTRY_PROJECT || "3rd-eye-supply",
  silent: true,
  widenClientFileUpload: true,
  tunnelRoute: "/monitoring",
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
  },
})
