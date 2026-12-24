import { Metadata } from "next"
import { notFound } from "next/navigation"
import ProductTemplate from "@modules/products/templates"
import { getSiteOrigin } from "@lib/util/site"
import { HttpTypes } from "@medusajs/types"

type Props = {
  params: Promise<{ countryCode: string; handle: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const { product } = await fetchProduct(params.handle, params.countryCode)
  
  if (!product) {
    return {
      title: "Product Not Found",
    }
  }
  
  const description = product.description
    ? product.description.substring(0, 155).trim() + (product.description.length > 155 ? "..." : "")
    : `${product.title} - Available at 3rd Eye Supply`

  // Page title carries the intention subtitle when Voice has set one (#24/#26):
  // "Rose Quartz Bracelet — For self-love" pattern.
  const pageTitle = product.subtitle
    ? `${product.title} — ${product.subtitle}`
    : product.title

  const origin = await getSiteOrigin()

  return {
    title: pageTitle,
    description,
    openGraph: {
      title: pageTitle,
      description,
      images: product.thumbnail ? [{ url: product.thumbnail }] : [],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description,
      images: product.thumbnail ? [product.thumbnail] : [],
    },
    alternates: {
      // Country-aware and absolute, matching the sitemap's URL pattern —
      // this used to hardcode `/us/...` for every region.
      canonical: `${origin}/${params.countryCode}/products/${params.handle}`,
    },
  }
}

// Direct fetch without SDK cookie helpers (which cause DYNAMIC_SERVER_USAGE)
async function fetchProduct(
  handle: string,
  countryCode: string
): Promise<{ product: HttpTypes.StoreProduct | null; region: HttpTypes.StoreRegion | null }> {
  const backendUrl = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY

  if (!backendUrl || !publishableKey) {
    return { product: null, region: null }
  }

  const headers = { "x-publishable-api-key": publishableKey }

  try {
    // Get regions
    const regionsRes = await fetch(`${backendUrl}/store/regions`, { headers })
    if (!regionsRes.ok) return { product: null, region: null }
    const regionsData = await regionsRes.json()
    const region = regionsData.regions?.find((r: HttpTypes.StoreRegion) =>
      r.countries?.some((c) => c.iso_2 === countryCode)
    )
    if (!region) return { product: null, region: null }

    // Resolve the product by handle (#147). The store API does support a
    // `handle` filter on Medusa 2.21.2 — the old "v2 returns 400" note here was
    // wrong, and listing the first 100 products then `find`-ing the handle made
    // every page past that cap a 404. `region_id` must stay: without it the
    // `*variants.calculated_price` expansion comes back null.
    // Fields cover what ProductTemplate needs, plus the specimen-label fields
    // (metadata, specs, collection) used by the PDP redesign (#24).
    const query = new URLSearchParams({
      limit: "1",
      handle,
      region_id: region.id,
      fields:
        "id,handle,title,subtitle,description,thumbnail,images,metadata,material,origin_country,weight,length,width,height,*collection,*variants.calculated_price,*variants.images,*variants.options,*variants.inventory_quantity,*variants.manage_inventory,*variants.allow_backorder,*options,*tags",
    })

    const productsRes = await fetch(
      `${backendUrl}/store/products?${query.toString()}`,
      { headers }
    )
    if (!productsRes.ok) return { product: null, region: null }
    const productsData = await productsRes.json()
    const product: HttpTypes.StoreProduct | null =
      productsData.products?.[0] ?? null

    return { product, region }
  } catch {
    return { product: null, region: null }
  }
}

type VariantWithPriceAndStock = HttpTypes.StoreProductVariant & {
  calculated_price?: {
    calculated_amount: number
    currency_code: string
  } | null
  inventory_quantity?: number | null
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
}

/**
 * Product structured data, built only from fields this page already
 * fetched for the template: the cheapest variant's calculated price
 * (Medusa amounts are minor units, so /100 for the major-unit price
 * schema.org expects), its currency, and stock derived the same way
 * ProductActions decides a variant can be bought. No reviews or
 * aggregateRating — the store has not earned any yet.
 */
async function buildProductJsonLd(
  product: HttpTypes.StoreProduct,
  region: HttpTypes.StoreRegion,
  countryCode: string
) {
  const origin = await getSiteOrigin()
  const url = `${origin}/${countryCode}/products/${product.handle}`
  const variants = (product.variants ?? []) as VariantWithPriceAndStock[]
  const priced = variants
    .filter((v) => v.calculated_price?.calculated_amount != null)
    .sort(
      (a, b) =>
        (a.calculated_price?.calculated_amount ?? 0) -
        (b.calculated_price?.calculated_amount ?? 0)
    )
  const cheapest = priced[0]

  const anyInStock = variants.some(
    (v) =>
      !v.manage_inventory ||
      v.allow_backorder ||
      (v.inventory_quantity ?? 0) > 0
  )

  const images = [
    product.thumbnail,
    ...(product.images ?? []).map((image) => image.url),
  ].filter((image): image is string => Boolean(image))

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    ...(product.description ? { description: product.description } : {}),
    ...(images.length ? { image: images } : {}),
    url,
    ...(cheapest
      ? {
          offers: {
            "@type": "Offer",
            url,
            priceCurrency:
              cheapest.calculated_price?.currency_code ??
              region.currency_code.toUpperCase(),
            // Minor units (cents) -> major units, as a plain decimal string.
            price: ((cheapest.calculated_price?.calculated_amount ?? 0) / 100).toFixed(2),
            availability: anyInStock
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          },
        }
      : {}),
  }
}

export default async function ProductPage(props: Props) {
  const params = await props.params
  const { product, region } = await fetchProduct(params.handle, params.countryCode)

  if (!product || !region) {
    notFound()
  }

  const jsonLd = await buildProductJsonLd(
    product,
    region,
    params.countryCode
  )

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProductTemplate
        product={product}
        region={region}
        countryCode={params.countryCode}
        images={product.images ?? []}
      />
    </>
  )
}
