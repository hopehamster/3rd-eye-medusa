import { HttpTypes } from "@medusajs/types"

import { getCanonGuides } from "@lib/canon"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { getProductShelf } from "@modules/store/data/shelves"

/**
 * "Read the guide" — the shop → guide half of the content loop.
 *
 * Small additive block for the product template: links the Canon guides
 * whose frontmatter `intents:` overlap this product's own intents
 * (product metadata intents, plus its shelf's intent from
 * getProductShelf — the same membership rules the shelf pages use).
 * Matching is exact intent-slug overlap only; a product with no guide
 * on any of its intents renders nothing, so no unrelated guide is ever
 * attached to a piece. Canon reading is a local file read (no backend
 * call, no cookies), so this is safe inside the statically rendered
 * parts of the PDP.
 */
export default async function ProductGuides({
  product,
}: {
  product: HttpTypes.StoreProduct
}) {
  const metadata = (product.metadata ?? {}) as Record<string, unknown>
  const rawIntents = metadata.intents
  const productIntents = new Set<string>(
    Array.isArray(rawIntents)
      ? rawIntents.map((v) => String(v).trim().toLowerCase()).filter(Boolean)
      : typeof rawIntents === "string"
        ? rawIntents
            .split(",")
            .map((v) => v.trim().toLowerCase())
            .filter(Boolean)
        : []
  )
  const shelf = getProductShelf(product)
  if (shelf) productIntents.add(shelf.intent)
  if (!productIntents.size) return null

  const guides = (await getCanonGuides())
    .filter((guide) =>
      guide.intents.some((intent) => productIntents.has(intent.toLowerCase()))
    )
    .slice(0, 3)
  if (!guides.length) return null

  return (
    <section
      className="mt-12 border-t border-paper-border pt-8"
      data-testid="product-guides"
    >
      <h2 className="type-h2 text-paper-text">Read the guide</h2>
      <ul className="mt-5 grid gap-4 small:grid-cols-3">
        {guides.map((guide) => (
          <li key={guide.slug}>
            <LocalizedClientLink
              href={`/guides/${guide.slug}`}
              className="group block"
            >
              <div className="specimen-card p-5 transition-colors group-hover:border-paper-accent/50">
                <p className="font-display text-lg text-paper-text group-hover:text-paper-accent">
                  {guide.title}
                </p>
                <p className="mt-2 font-humanist text-sm leading-relaxed text-paper-muted line-clamp-2">
                  {guide.excerpt}
                </p>
              </div>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>
    </section>
  )
}
