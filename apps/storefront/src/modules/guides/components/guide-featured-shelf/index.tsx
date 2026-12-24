import { HttpTypes } from "@medusajs/types"

import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ShelfProductCard from "@modules/store/components/shelf-product-card"
import {
  filterShelfProducts,
  getShelf,
  type ShelfDefinition,
} from "@modules/store/data/shelves"

/**
 * "Featured on the [shelf]" — the guide → shop half of the content loop.
 *
 * A guide's canon frontmatter carries `intents:`; the shelves are keyed
 * by the same intent slugs (modules/store/data/shelves). When one of a
 * guide's intents is a shelf intent, this block shows that shelf's own
 * products — selected by filterShelfProducts, the shelf page's own
 * selector, and rendered with the shelf page's own card, so the photos
 * are the real catalogue thumbnails. A guide whose intents are not
 * shelf intents renders nothing: no block is invented for it.
 *
 * Data comes from a direct store-API fetch, NOT the SDK data helpers:
 * the guide page is statically generated, and the helpers call
 * cookies() and throw DYNAMIC_SERVER_USAGE there — the same reason
 * RelatedProducts fetches directly. Any failure degrades to no block.
 */
async function fetchShelfProducts(
  shelf: ShelfDefinition,
  countryCode: string
): Promise<HttpTypes.StoreProduct[]> {
  const backendUrl = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
  if (!backendUrl || !publishableKey) return []

  const headers = { "x-publishable-api-key": publishableKey }
  try {
    const regionsRes = await fetch(`${backendUrl}/store/regions`, { headers })
    if (!regionsRes.ok) return []
    const regionsData = await regionsRes.json()
    const region = regionsData.regions?.find((r: HttpTypes.StoreRegion) =>
      r.countries?.some((c) => c.iso_2 === countryCode)
    )
    if (!region) return []

    const fields =
      "id,handle,title,thumbnail,material,*images,*variants.calculated_price,+metadata"
    // Page through the WHOLE catalogue before filtering (#147): a single
    // limit=100 page silently drops every product past the first 100, so a
    // shelf whose products sit past the cap would render an empty block.
    // Same offset-paging shape as RelatedProducts.
    const PAGE_SIZE = 100
    const MAX_PAGES = 50
    const collected: HttpTypes.StoreProduct[] = []
    for (let page = 0; page < MAX_PAGES; page++) {
      const offset = page * PAGE_SIZE
      const res = await fetch(
        `${backendUrl}/store/products?limit=${PAGE_SIZE}&offset=${offset}&region_id=${region.id}&fields=${fields}`,
        { headers }
      )
      if (!res.ok) return []
      const data = await res.json()
      const batch = (data.products ?? []) as HttpTypes.StoreProduct[]
      collected.push(...batch)
      if (
        batch.length < PAGE_SIZE ||
        (typeof data.count === "number" && offset + PAGE_SIZE >= data.count)
      ) {
        break
      }
    }
    return filterShelfProducts(collected, shelf)
  } catch {
    return []
  }
}

export default async function GuideFeaturedShelf({
  intents,
  countryCode,
}: {
  /** The guide's canon `intents:` frontmatter values. */
  intents: string[]
  countryCode: string
}) {
  const shelf = intents
    .map((intent) => getShelf(intent))
    .find((s): s is ShelfDefinition => Boolean(s))
  if (!shelf) return null

  const products = (await fetchShelfProducts(shelf, countryCode)).slice(0, 4)
  if (!products.length) return null

  return (
    <section
      className="mt-12 border-t border-white/10 pt-8"
      data-testid="guide-featured-shelf"
    >
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h2 className="type-h2">Featured on the {shelf.label} shelf</h2>
        <LocalizedClientLink
          href={`/store/shelf/${shelf.intent}`}
          className="shrink-0 text-sm underline decoration-violet-400 underline-offset-4"
        >
          Shop the {shelf.label.toLowerCase()} shelf
        </LocalizedClientLink>
      </div>
      <ul className="grid grid-cols-2 gap-5 small:grid-cols-4">
        {products.map((product, index) => (
          <li key={product.id}>
            <ShelfProductCard product={product} index={index} />
          </li>
        ))}
      </ul>
    </section>
  )
}
