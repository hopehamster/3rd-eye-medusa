import React, { Suspense } from "react"

import ImageGallery from "@modules/products/components/image-gallery"
import { hasReal3DModel } from "@modules/products/components/crystal-viewer/stone-profile"
import BuyBoxTrust from "@modules/products/components/buy-box-trust"
import ProductActions from "@modules/products/components/product-actions"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import { getProductShelf } from "@modules/store/data/shelves"
import ProductViewTracker from "@modules/products/components/product-view-tracker"
import RelatedProducts from "@modules/products/components/related-products"
import ProductGuides from "@modules/products/components/product-guides"
import RitualBlock from "@modules/products/components/ritual-block"
import TrustNotes from "@modules/products/components/trust-notes"
import ProductInfo from "@modules/products/templates/product-info"
import SkeletonRelatedProducts from "@modules/skeletons/templates/skeleton-related-products"
import { notFound } from "next/navigation"
import { HttpTypes } from "@medusajs/types"

import ProductActionsWrapper from "./product-actions-wrapper"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
  images: HttpTypes.StoreProductImage[]
}

/**
 * Specimen-card PDP layout (bright apothecary redesign, issue #24).
 * Daylight imagery left; specimen-label panel right (name, intention
 * subtitle, price + add to cart, spec rows, trust furniture), sticky on
 * desktop.
 *
 * The panel is read top-down as a buying decision: name and intention,
 * then price and add-to-cart, then the long read (description, spec rows).
 * ProductInfo renders in two passes so nothing seller-written sits between
 * the customer and the price. On mobile the panel leads and the gallery
 * follows, so price + add-to-cart are in the first viewport at 390 too.
 *
 * Below the fold: story + ritual block, related pieces. Shipping,
 * returns, and payment are stated once, in the BuyBoxTrust block in
 * the panel below the buy block (#359) — the old below-fold
 * Shipping & Returns tab repeated them and is gone.
 */
const ProductTemplate: React.FC<ProductTemplateProps> = ({
  product,
  region,
  countryCode,
  images,
}) => {
  if (!product || !product.id) {
    return notFound()
  }

  // Breadcrumb (#357): Store, then the product's own shelf, then the
  // product. A product on no shelf skips the middle step.
  const shelf = getProductShelf(product)
  const breadcrumbItems = [
    { label: "Store", href: "/store" },
    ...(shelf
      ? [{ label: shelf.label, href: `/store/shelf/${shelf.intent}` }]
      : []),
    {
      label: product.title ?? "Product",
      href: product.handle ? `/products/${product.handle}` : undefined,
    },
  ]

  return (
    <div className="bg-paper-bg paper-grain text-paper-text font-humanist">
      <ProductViewTracker
        productId={product.id}
        title={product.title}
        handle={product.handle ?? undefined}
      />
      <div className="max-w-6xl mx-auto px-6 py-12" data-testid="product-container">
        <div className="mb-10">
          <Breadcrumbs items={breadcrumbItems} />
        </div>
        <div className="grid grid-cols-1 small:grid-cols-12 gap-12 items-start">
          <div className="order-2 w-full min-w-0 small:order-1 small:col-span-7 small:sticky small:top-24">
            {/* Keyed by handle so a soft navigation to another product
                remounts the gallery fresh instead of carrying the old
                thumbnail selection over (issue #227). */}
            <ImageGallery
              key={product.handle}
              images={images}
              title={product.title}
              handle={product.handle ?? ""}
              has3DModel={hasReal3DModel(
                (product.metadata ?? null) as Record<
                  string,
                  unknown
                > | null
              )}
            />
          </div>
          <div className="order-1 w-full small:order-2 small:col-span-5 flex flex-col gap-y-8">
            <div className="bg-paper-raised border border-paper-border rounded-specimen p-6 flex flex-col gap-y-8">
              <ProductInfo product={product} part="summary" />
              <Suspense
                fallback={
                  <ProductActions
                    disabled={true}
                    product={product}
                    region={region}
                  />
                }
              >
                <ProductActionsWrapper id={product.id} region={region} />
              </Suspense>
            </div>
            <BuyBoxTrust />
            <ProductInfo product={product} part="details" />
            <TrustNotes />
          </div>
        </div>

        <RitualBlock product={product} />
        {/* Additive only: links Canon guides sharing this product's
            intents; renders nothing when no guide matches. */}
        <Suspense fallback={null}>
          <ProductGuides product={product} />
        </Suspense>
      </div>
      <div
        className="content-container pb-16 small:pb-24"
        data-testid="related-products-container"
      >
        <Suspense fallback={<SkeletonRelatedProducts />}>
          <RelatedProducts product={product} countryCode={countryCode} />
        </Suspense>
      </div>
    </div>
  )
}

export default ProductTemplate
