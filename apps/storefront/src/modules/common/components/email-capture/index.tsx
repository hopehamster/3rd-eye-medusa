"use client"

import { FormEvent, useState } from "react"

import { sdk } from "@lib/config"

export type EmailCaptureSource = "footer" | "oracle" | "ritual-builder"

/**
 * Email capture form — the one client component behind every capture
 * surface (footer, Oracle page, Ritual Builder). Posts to the backend's
 * POST /store/email-subscribers route, which stores the address in the
 * email-marketing module and (behind EMAIL_FLOWS_ENABLED, default OFF)
 * runs the welcome flow. No third-party list, no tracking pixel.
 *
 * Copy stays claims-gate clean: it says what the list is and how often
 * it writes — no offers, no urgency, no product claims.
 */
export default function EmailCapture({
  source,
  heading = "Letters from the shop",
  blurb = "New pieces, new Canon guides, and notes from the Oracles — every so often, and no noise in between.",
  testId = "email-capture",
}: {
  source: EmailCaptureSource
  heading?: string
  blurb?: string
  testId?: string
}) {
  const [email, setEmail] = useState("")
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">(
    "idle"
  )

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (state === "sending") return
    setState("sending")
    try {
      await sdk.client.fetch("/store/email-subscribers", {
        method: "POST",
        body: { email: email.trim(), source },
      })
      setState("done")
    } catch {
      setState("error")
    }
  }

  if (state === "done") {
    return (
      <div data-testid={testId}>
        <p className="font-display text-[15px] font-normal text-paper-text mb-2">
          {heading}
        </p>
        <p
          className="font-humanist text-[13px] leading-relaxed text-paper-muted"
          role="status"
        >
          Thank you — you're on the list.
        </p>
      </div>
    )
  }

  return (
    <div data-testid={testId}>
      <p className="font-display text-[15px] font-normal text-paper-text mb-2">
        {heading}
      </p>
      <p className="font-humanist text-[13px] leading-relaxed text-paper-muted mb-3">
        {blurb}
      </p>
      <form onSubmit={onSubmit} className="flex flex-col gap-2">
        <label className="sr-only" htmlFor={`${testId}-email`}>
          Email address
        </label>
        <input
          id={`${testId}-email`}
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="border border-paper-border bg-paper-bg rounded-specimen px-3 py-2 font-humanist text-[13px] text-paper-text placeholder:text-paper-faint"
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="btn-paper self-start disabled:opacity-60"
        >
          {state === "sending" ? "Subscribing…" : "Subscribe"}
        </button>
        {state === "error" && (
          <p
            className="font-humanist text-[13px] text-paper-muted"
            role="alert"
          >
            That didn't go through — please check the address and try
            again.
          </p>
        )}
      </form>
    </div>
  )
}
