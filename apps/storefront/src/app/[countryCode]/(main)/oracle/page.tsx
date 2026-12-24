import { Metadata } from "next"
import OracleExperience from "@modules/oracle/components/oracle-experience"
import OracleMemory from "@modules/oracle/components/oracle-memory"
import EmailCapture from "@modules/common/components/email-capture"
import { retrieveCustomer } from "@lib/data/customer"

export const metadata: Metadata = {
  title: "The Oracles | 3rd Eye Supply",
  description:
    "Ask the Oracles for metaphysical guidance — or take the guided quiz. Products, rituals, and knowledge, tailored to what you need.",
}

export default async function OraclePage({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ about?: string }>
}) {
  const { countryCode } = await params
  const { about } = await searchParams
  const customer = await retrieveCustomer()
  const initialQuestion = about
    ? `I'm looking at "${about.replace(/-/g, " ")}" in your shop. Tell me about it — is it right for me?`
    : undefined
  return (
    <>
      <OracleExperience
        countryCode={countryCode}
        initialAbout={initialQuestion}
        isSignedIn={Boolean(customer)}
      />
      {/* Renders nothing for guests; the control is for members with memory. */}
      <OracleMemory />
      {/* Email capture (source="oracle"): same shared form as the footer,
          stored by the same backend route. */}
      <div className="mx-auto max-w-md px-6 pb-12">
        <EmailCapture
          source="oracle"
          heading="Letters from the Oracles"
          blurb="Occasional letters with new pieces and new Canon guides. No noise in between."
          testId="oracle-email-capture"
        />
      </div>
    </>
  )
}
