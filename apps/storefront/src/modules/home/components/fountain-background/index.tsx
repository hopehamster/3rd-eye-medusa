"use client"

import { useEffect, useState } from "react"
import { useReducedMotion } from "framer-motion"

/**
 * Full-page fountain background (issue #331, Michael's call).
 *
 * A generated video of a zen stone fountain — running water, ripples —
 * sits behind the whole homepage, fixed in place while the page
 * scrolls over it. The camera in the clip never moves and the end is
 * blended into the start, so the loop has no visible seam. The clip
 * was upscaled to 4K (3840x2160) with Topaz on fal; large screens get
 * the 4K file, everything else the 1080p file.
 *
 * Visibility rework (issue #335, Platter & Aperture): the paper wash
 * that used to sit over the video is GONE — it choked the fountain
 * down to a faint smudge everywhere, even where no words are. The
 * only layer over the video now is a whisper of the shop's green
 * (accent at 10%) to tie the footage to the palette. Text safety no
 * longer lives here: it lives in the sections, where every piece of
 * copy now sits on a solid paper platter (card or plaque) and the
 * bands between them are transparent, so the water runs at full
 * strength around the words and never under them. With reduced
 * motion the video never plays — its still poster frame stands as
 * the background instead.
 *
 * Stacking: this layer is fixed at z-0. The homepage sections ride in
 * a relative z-[5] wrapper, and the layout blocks that share the
 * viewport with it (footer, consent band, cart-mismatch banner)
 * carry relative z-[5] too, so they paint above the water while the
 * free-shipping popup (z-10) and the nav (z-40) stay above them.
 *
 * The files live in the repo under public/videos/.
 *
 * Download fix (issue #344): the resolution is chosen BEFORE any
 * video file can start downloading. The component first renders only
 * the poster still; an effect then reads the viewport width once and
 * only after that decision is known is a <video> element mounted at
 * all, carrying <source> elements for exactly one resolution — WebM
 * first, MP4 as the fallback — so a wide screen never downloads a
 * byte of the 1080p file and a narrow screen never downloads a byte
 * of the 4K file. (The previous version mounted the 1080p MP4 with
 * preload="auto" and swapped the src to 4K in an effect afterwards,
 * so large screens paid for both downloads.) This hero sits above
 * the fold, so it is deliberately NOT lazy-loaded: per Modern Web
 * Guidance, lazy loading an LCP-region video would delay both its
 * poster and its data; instead the saving comes from downloading
 * exactly one file, in the best format the browser supports.
 */
const VIDEO_1080_WEBM = "/videos/zen-fountain-hero-loop-1080.webm"
const VIDEO_1080_MP4 = "/videos/zen-fountain-hero-loop-1080.mp4"
const VIDEO_4K_WEBM = "/videos/zen-fountain-hero-loop-4k.webm"
const VIDEO_4K_MP4 = "/videos/zen-fountain-hero-loop-4k.mp4"
const POSTER = "/videos/zen-fountain-poster-1920.jpg"
const WIDE_VIEWPORT_MIN_WIDTH = 1600

const FountainBackground = () => {
  const prefersReducedMotion = useReducedMotion()
  // null = the viewport has not been measured yet. No <video> is
  // rendered in that state, so no video download can begin before
  // the resolution choice is made.
  const [isWideViewport, setIsWideViewport] = useState<boolean | null>(null)

  useEffect(() => {
    setIsWideViewport(window.innerWidth >= WIDE_VIEWPORT_MIN_WIDTH)
  }, [])

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {prefersReducedMotion || isWideViewport === null ? (
        <img
          src={POSTER}
          alt=""
          className="h-full w-full object-cover object-[35%_50%]"
        />
      ) : (
        <video
          key={isWideViewport ? "4k" : "1080"}
          poster={POSTER}
          className="h-full w-full object-cover object-[35%_50%]"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        >
          {isWideViewport ? (
            <>
              <source src={VIDEO_4K_WEBM} type="video/webm" />
              <source src={VIDEO_4K_MP4} type="video/mp4" />
            </>
          ) : (
            <>
              <source src={VIDEO_1080_WEBM} type="video/webm" />
              <source src={VIDEO_1080_MP4} type="video/mp4" />
            </>
          )}
        </video>
      )}
      <div className="absolute inset-0 bg-[#2E5339]/10" />
    </div>
  )
}

export default FountainBackground
