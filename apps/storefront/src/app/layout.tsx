import { getBaseURL } from "@lib/util/env"
import { Metadata, Viewport } from "next"
import { Fraunces, Source_Sans_3 } from "next/font/google"
import FilmGrain from "@modules/common/components/film-grain"
import ScrollProgress from "@modules/common/components/scroll-progress"
import ScrollReset from "@modules/common/components/scroll-reset"
import PostHogProvider from "@modules/analytics/components/posthog-provider"
import "styles/globals.css"

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: ["300", "400", "500", "600"],
})

// Issue #354: Source Sans 3 is the body font the Tailwind config names
// (`font-humanist`); it must actually be loaded here or every use falls
// back to system fonts.
const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-humanist",
  display: "swap",
  weight: ["300", "400", "600", "700"],
})

export const viewport: Viewport = {
  themeColor: "#FAF6EF",
}

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  title: {
    default: "Crystals, Ritual Objects & Spiritual Goods",
    template: "%s | 3rd Eye Supply",
  },
  description:
    "Where AI meets the metaphysical arts — a wellness shop unlike any other. Four AI guides who know every stone on the shelf, a Ritual Builder, and real stones described plainly. Nothing promised but the stone itself.",
  openGraph: {
    title: "3rd Eye Supply — Crystals, Ritual Objects & Spiritual Goods",
    description:
      "Where AI meets the metaphysical arts — a wellness shop unlike any other. Four AI guides who know every stone on the shelf, a Ritual Builder, and real stones described plainly. Nothing promised but the stone itself.",
    siteName: "3rd Eye Supply",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "3rd Eye Supply — Crystals, Ritual Objects & Spiritual Goods",
    description:
      "Where AI meets the metaphysical arts — a wellness shop unlike any other. Four AI guides who know every stone on the shelf, a Ritual Builder, and real stones described plainly. Nothing promised but the stone itself.",
  },
}

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${sourceSans.variable}`}>
      <body className="bg-paper-bg text-paper-text font-humanist antialiased flex h-[100dvh] flex-col overflow-hidden">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-specimen focus:border focus:border-paper-border focus:bg-paper-raised focus:px-4 focus:py-2 focus:text-paper-text focus:outline-none"
        >
          Skip to main content
        </a>
        <PostHogProvider>
          <ScrollReset />
          <FilmGrain />
          <ScrollProgress />
          {/*
            Issue #149: the app shell is a height-locked flex column. <main> is
            the only scroll area and takes whatever height the consent band
            (rendered by PostHogProvider after it) leaves. The band therefore
            reserves its own space at the bottom of the viewport instead of
            overlaying content, so no primary action can sit underneath it.
          */}
          <main
            id="main-content"
            tabIndex={-1}
            data-scroll-root
            className="relative flex-1 min-h-0 overflow-y-auto"
          >
            {props.children}
          </main>
        </PostHogProvider>
      </body>
    </html>
  )
}
