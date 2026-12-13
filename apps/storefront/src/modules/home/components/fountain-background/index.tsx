"use client"

import { useEffect, useRef, useState } from "react"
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
// 2026-12-12 audit: the 1080 loop (2,457.7 KiB measured) was most of
// the phone page weight. Phones and save-data visitors keep the same
// fountain as its poster still; no video file is downloaded there.
const POSTER_ONLY_MAX_WIDTH = 767

const FountainBackground = () => {
  const prefersReducedMotion = useReducedMotion()
  // null = the viewport has not been measured yet. No <video> is
  // rendered in that state, so no video download can begin before
  // the resolution choice is made.
  const [mode, setMode] = useState<"poster" | "1080" | "4k" | null>(null)
  // Truthful until the element itself says otherwise: a <video> starts
  // paused, and onPlay/onPause below keep this in sync with actual
  // playback (including blocked autoplay), never with a hopeful flip.
  const [paused, setPaused] = useState(true)
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const saveData = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection?.saveData
    if (saveData || window.innerWidth <= POSTER_ONLY_MAX_WIDTH) {
      setMode("poster")
    } else {
      setMode(window.innerWidth >= WIDE_VIEWPORT_MIN_WIDTH ? "4k" : "1080")
    }
  }, [])

  const showVideo = !prefersReducedMotion && (mode === "1080" || mode === "4k")

  const togglePaused = () => {
    const video = videoRef.current
    if (!video) {
      return
    }
    if (video.paused) {
      // State changes only when the play event fires; a rejected play()
      // (for example an interrupted or blocked start) leaves it paused.
      video.play().catch(() => setPaused(true))
    } else {
      video.pause()
    }
  }

  // Pause control placement: bottom-LEFT, fixed 160px wide, and only at
  // 768px+ where the video mounts (a desktop-first load resized narrower
  // hides it). At 768px it spans x 16-176, while the free-shipping popup
  // (400px, right-5) starts at x 348 and BackToTop (40px, right-5) at
  // x 708; the consent band sits below --consent-dock. No persistent
  // fixed control shares this slot. The changing label is the one
  // accessible state pattern (no aria-pressed).
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {!showVideo ? (
          <img
            src={POSTER}
            alt=""
            className="h-full w-full object-cover object-[35%_50%]"
          />
        ) : (
          <video
            ref={videoRef}
            key={mode}
            poster={POSTER}
            className="h-full w-full object-cover object-[35%_50%]"
            autoPlay
            muted
            loop
            playsInline
            onPlay={() => setPaused(false)}
            onPause={() => setPaused(true)}
            preload="auto"
          >
            {mode === "4k" ? (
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
      {showVideo && (
        <button
          type="button"
          onClick={togglePaused}
          style={{ bottom: "calc(var(--consent-dock, 0px) + 1rem)" }}
          className="fixed left-4 z-[6] hidden min-h-[44px] w-[160px] items-center justify-center rounded-specimen border border-paper-border bg-paper-raised/95 px-3 font-humanist text-[12px] font-semibold text-paper-text hover:border-paper-accent min-[768px]:inline-flex"
        >
          {paused ? "Play background" : "Pause background"}
        </button>
      )}
    </>
  )
}

export default FountainBackground
