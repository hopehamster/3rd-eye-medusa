import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Quiz greeter (issue #21) — the guided quiz as the front door, not a
 * buried tab. The options below mirror the first question of the
 * existing Oracle quiz; every entry lands on /oracle, where the quiz
 * and chat live (OracleExperience). Final copy: Agent Voice (issue #26).
 */
const STARTERS = [
  "I need protection",
  "I can't sleep well",
  "I feel scattered",
  "Matters of the heart",
  "I'm grieving",
  "I want more abundance",
]

const QuizGreeter = () => {
  return (
    <section className="border-y border-paper-borderSoft paper-grain text-paper-text">
      <div className="content-container relative z-[2] py-16 small:py-20">
        <div className="mx-auto max-w-3xl rounded-specimen border border-paper-border bg-paper-raised p-8">
        <div className="grid grid-cols-1 gap-10 small:grid-cols-[1fr_1.2fr] small:gap-16">
          <div>
            <h2 className="type-h2 text-paper-text">
              Not sure where to begin?
            </h2>
            <p className="mt-4 max-w-md font-humanist text-base leading-7 text-paper-muted">
              Most people do not walk in knowing stone names. Start with
              what is going on, and the Oracles will ask a few short
              questions and point you at the stones that fit — and the
              ones to skip.
            </p>
            {/* Secondary weight (#356): the quiz keeps its own label
                but renders as a text link — the filled primary button
                everywhere is the one shared "Ask the Oracles". */}
            <LocalizedClientLink
              href="/oracle"
              className="mt-7 inline-flex min-h-[44px] items-center font-humanist text-[13px] font-semibold text-paper-accent underline decoration-paper-border underline-offset-4 hover:decoration-paper-accent"
            >
              Take the guided quiz
            </LocalizedClientLink>
          </div>

          <div>
            <p className="font-humanist text-base font-semibold text-paper-text">
              What brings you in?
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              {STARTERS.map((label) => (
                <LocalizedClientLink
                  key={label}
                  href="/oracle"
                  className="inline-flex min-h-[44px] items-center border border-paper-border bg-paper-raised px-4 py-2.5 font-humanist text-sm text-paper-text transition-colors duration-200 hover:border-paper-accent hover:text-paper-accent"
                >
                  {label}
                </LocalizedClientLink>
              ))}
            </div>
            <p className="mt-5 font-humanist text-sm leading-6 text-paper-muted">
              Or skip the questions and ask the Oracles in your own words —
              they answer from the shop's own shelves, not the whole
              internet.
            </p>
          </div>
        </div>
        </div>
      </div>
    </section>
  )
}

export default QuizGreeter
