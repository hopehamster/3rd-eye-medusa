import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { getCanonGuides } from "@lib/canon"

const GuidesPreview = async () => {
  let guides: { slug: string; title: string; excerpt: string }[] = []
  try {
    guides = (await getCanonGuides()).slice(0, 3)
  } catch {
    return null
  }

  if (!guides.length) {
    return null
  }

  return (
    <div className="content-container py-16 small:py-24">
      <div className="text-center mb-10">
        <p className="text-xs uppercase tracking-widest text-paper-accent mb-2">
          From the canon
        </p>
        <h2 className="type-h2 text-paper-text">
          Learn the craft
        </h2>
        <p className="text-paper-muted mt-2 max-w-xl mx-auto">
          Plain-language guides on crystals, rituals, and the metaphysical
          basics — the same knowledge the Oracles draw on.
        </p>
      </div>
      <div className="grid gap-4 small:grid-cols-3">
        {guides.map((g) => (
          <LocalizedClientLink
            key={g.slug}
            href={`/guides/${g.slug}`}
            className="group rounded-specimen border border-paper-borderSoft bg-paper-raised p-6 hover:border-paper-accent/50 hover:bg-paper-surface transition"
          >
            <h3 className="font-display text-lg text-paper-text group-hover:text-paper-accentBright transition mb-2">
              {g.title}
            </h3>
            <p className="text-sm text-paper-muted line-clamp-3">{g.excerpt}</p>
          </LocalizedClientLink>
        ))}
      </div>
      <div className="text-center mt-8">
        <LocalizedClientLink
          href="/guides"
          className="text-sm text-paper-accent hover:text-paper-accentBright transition"
        >
          Browse all guides →
        </LocalizedClientLink>
      </div>
    </div>
  )
}

export default GuidesPreview
