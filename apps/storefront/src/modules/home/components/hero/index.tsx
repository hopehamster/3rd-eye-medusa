"use client"

import Image from "next/image"
import { motion, useReducedMotion } from "framer-motion"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Homepage hero — Bright Apothecary (issue #21).
 *
 * Daylight photo of a real stone, plain headline, one specific claim.
 * No centered cosmic type, no glow effects.
 *
 * Positioning (2026-11-28): the eyebrow carries the store's claim —
 * where AI meets the metaphysical arts — above
 * the unchanged headline. The Oracles are the primary button now;
 * the shelves are the second door.
 *
 * Headline is two deliberate lines at every width (issue #144). It used to
 * run three lines at 1440 and five at 390 and push the CTA to the fold edge.
 * The cut clause — "Nothing promised but the stone itself." — opens the
 * supporting paragraph instead, so the voice still reads as a decision.
 *
 * Photo: a real product from the catalogue, chosen in
 * modules/home/data/featured.ts and captioned from its own listing (#145
 * follow-up). It used to be a hard-coded third-party URL, which meant the
 * biggest image on the site was not something the shop sells.
 *
 * Entrance (issue #198, removed in #343): the headline, photo, and
 * buttons used to fade in staggered from opacity 0. Framer Motion baked
 * that hidden state into the server-rendered output, so the hero could
 * not paint until hydration. They now render in their final, visible
 * state in the server output — no opacity-0 start, no stagger delays.
 *
 * Slow drift (issue #209): the photo breathes almost imperceptibly,
 * growing from 100% to 103% and back over about 20 seconds. The scale
 * runs on the photo wrapper inside the overflow-hidden card, so the
 * edges crop slightly as it grows. No glow effects. With reduced
 * motion the drift is off — the photo stays at 100%.
 *
 * Fountain (issue #331): the zen fountain video runs behind the whole
 * homepage (modules/home/components/fountain-background).
 *
 * Platter & Aperture (issue #335): the paper gradient scrim the hero
 * used to lay over the water is gone. The copy column now sits on a
 * solid paper plaque, so the headline stays crisp, and the right
 * side of the hero is open water around the product card. The
 * headline, copy, buttons, and product card are unchanged.
 *
 * First screen (2026-12-12 proof, PR #370): the consent band is not an
 * overlay -- <main> ends above it, so actions below that line are simply
 * below the scroll fold. Measured: at 390x844 Browse the shelves wrapped
 * to a second row under the fold, and at 1024x768 both actions crossed
 * it. Below large only, the plaque spacing is a little tighter, the
 * paragraph stays 16px (18px returns at large), and on phone the button
 * padding and gap let both actions share one row. Same layout, order,
 * copy, and large-desktop spacing. At 320x700 the copy alone is taller
 * than the space the consent band leaves, so the actions are reached by
 * scrolling there; fitting them would mean cutting copy or type.
 */
const Hero = ({ product }: { product: HttpTypes.StoreProduct | null }) => {
  const prefersReducedMotion = useReducedMotion()
  const picture = product?.thumbnail || product?.images?.[0]?.url || null
  const caption = product?.title?.trim() || null
  const material = product?.material?.trim() || "natural stone"

  return (
    <section className="relative border-b border-paper-border paper-grain text-paper-text">
      <div className="content-container relative z-[2] grid grid-cols-1 items-center gap-8 py-6 small:grid-cols-2 small:gap-14 sm:py-12 large:py-28">
        <div className="rounded-specimen border border-paper-border bg-paper-bg/95 p-5 sm:p-8 large:p-12">
          <div>
            <p className="mb-2 font-humanist large:mb-5 text-[12px] font-semibold uppercase tracking-[0.18em] text-paper-accent">
              Where AI meets the metaphysical arts — a wellness shop unlike any other.
            </p>
            <h1 className="type-h1 text-paper-text">
              Real stones.
              <br />
              Plain talk.
            </h1>
            <p className="mt-3 max-w-md large:mt-6 font-humanist text-[16px] leading-relaxed text-paper-muted large:text-[18px]">
              Nothing promised but the stone itself. And something no other
              crystal shop has: a counter staffed by AI guides who know
              every stone on our shelves. Tell them what is going on in
              your own words — they will point you at the right stone, and
              tell you which ones to skip. Bracelets, sets, and small ritual
              objects in natural stone, every piece described the way it
              actually is — color, cut, weight, and what people have
              traditionally reached for it for.
            </p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-4 large:mt-9">
            <LocalizedClientLink
              href="/oracle"
              className="inline-flex h-12 items-center justify-center rounded-specimen bg-paper-accent px-5 sm:px-8 font-humanist text-[12px] font-semibold uppercase tracking-wider text-paper-raised transition-colors duration-200 hover:bg-[#24422D]"
            >
              Ask the Oracles
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/store"
              className="inline-flex min-h-[44px] items-center px-1 font-humanist text-[13px] font-semibold text-paper-accent underline decoration-paper-border underline-offset-4 hover:decoration-paper-accent"
            >
              Browse the shelves
            </LocalizedClientLink>
          </div>
        </div>

        {picture && (
          <div>
            <LocalizedClientLink
              href={product?.handle ? `/products/${product.handle}` : "/store"}
              className="specimen-card block overflow-hidden"
            >
              <motion.div
                className="relative aspect-[4/3] w-full"
                animate={
                  prefersReducedMotion
                    ? { scale: 1 }
                    : { scale: [1, 1.03, 1] }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 20, repeat: Infinity, ease: "easeInOut" }
                }
              >
                <Image
                  src={picture}
                  alt={caption ? `${caption}, ${material}` : "A piece from the shop"}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
              </motion.div>
              <div className="specimen-label mx-5 my-4 flex items-baseline justify-between gap-4">
                <span>{caption}</span>
                <span className="font-humanist text-sm text-paper-muted">
                  {material}
                </span>
              </div>
            </LocalizedClientLink>
          </div>
        )}
      </div>
    </section>
  )
}

export default Hero
