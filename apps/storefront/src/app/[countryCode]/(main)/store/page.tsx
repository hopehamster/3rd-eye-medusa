import { Metadata } from "next"
import { notFound } from "next/navigation"

import { isOfflineMode } from "@lib/data/offline"
import { getRegion } from "@lib/data/regions"
import { getSiteOrigin } from "@lib/util/site"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import ShelfIndex from "@modules/store/components/shelf-index"
import StoreTemplate from "@modules/store/templates"
import PaginatedProducts from "@modules/store/templates/paginated-products"

export async function generateMetadata(props: {
  params: Promise<{ countryCode: string }>
}): Promise<Metadata> {
  const { countryCode } = await props.params
  const origin = await getSiteOrigin()

  return {
    title: "Store",
    description: "Explore all of our products.",
    alternates: {
      canonical: `${origin}/${countryCode}/store`,
    },
  }
}

export default async function StorePage(props: {
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)

  if (!region) {
    notFound()
  }

  // Breadcrumb (#357): the store page is the top of the trail.
  const breadcrumb = (
    <div className="paper-grain bg-paper-bg text-paper-text">
      <div className="content-container relative z-[2] pt-6">
        <Breadcrumbs items={[{ label: "Store", href: "/store" }]} />
      </div>
    </div>
  )

  // In offline mode, the InstantSearch backend is unavailable.
  // Use the server-side product listing with fallback data instead.
  if (isOfflineMode()) {
    return (
      <>
        {breadcrumb}
        <ShelfIndex region={region} />
        <div className="py-6 content-container" data-testid="category-container">
          <div className="mb-8 text-2xl-semi">
            <h1 data-testid="store-page-title">All products</h1>
          </div>
          <PaginatedProducts
            sortBy="created_at"
            page={1}
            countryCode={countryCode}
          />
        </div>
      </>
    )
  }

  return (
    <>
      {breadcrumb}
      <ShelfIndex region={region} />
      <StoreTemplate currencyCode={region.currency_code} />
    </>
  )
}
