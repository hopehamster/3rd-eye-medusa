import EmailCapture from "@modules/common/components/email-capture"

/**
 * Ritual Builder email capture — UI only, by design.
 *
 * A thin wrapper over the shared EmailCapture form with ritual-specific
 * copy and source="ritual-builder", so subscribers captured here are
 * distinguishable in the email-marketing module from footer signups.
 * All behaviour (validation, POST /store/email-subscribers, states)
 * lives in the shared component and the backend route.
 */
export default function RitualEmailCapture() {
  return (
    <div className="mt-12 border-t border-paper-border pt-8">
      <EmailCapture
        source="ritual-builder"
        heading="Keep the ritual going"
        blurb="Occasional letters with new pieces and Canon guides for the intentions you work with. No noise in between."
        testId="ritual-email-capture"
      />
    </div>
  )
}
