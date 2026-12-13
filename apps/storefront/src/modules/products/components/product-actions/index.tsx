"use client"

import { addToCart } from "@lib/data/cart"
import { trackAddToCart } from "@lib/analytics"
import { useIntersection } from "@lib/hooks/use-in-view"
import { CheckCircleMiniSolid } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import Divider from "@modules/common/components/divider"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import QuantityStepper from "@modules/products/components/product-actions/quantity-stepper"
import { isEqual } from "lodash"
import { useParams, usePathname, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import ProductPrice from "../product-price"
import MobileActions from "./mobile-actions"
import { useRouter } from "next/navigation"

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
}

// How long the button shows the green "Added" confirmation after a
// successful add before settling back to "Add to cart".
const ADDED_CONFIRM_MS = 1500

const optionsAsKeymap = (
  variantOptions: HttpTypes.StoreProductVariant["options"]
) => {
  return variantOptions?.reduce((acc: Record<string, string>, varopt) => {
    if (varopt.option_id) acc[varopt.option_id] = varopt.value
    return acc
  }, {})
}

export default function ProductActions({
  product,
  disabled,
}: ProductActionsProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [options, setOptions] = useState<Record<string, string | undefined>>({})
  const [isAdding, setIsAdding] = useState(false)
  const [justAdded, setJustAdded] = useState(false)
  const addedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [quantity, setQuantity] = useState(1)
  const countryCode = useParams().countryCode as string

  // If there is only 1 variant, preselect the options
  useEffect(() => {
    if (product.variants?.length === 1) {
      const variantOptions = optionsAsKeymap(product.variants[0].options)
      setOptions(variantOptions ?? {})
    }
  }, [product.variants])

  const selectedVariant = useMemo(() => {
    if (!product.variants || product.variants.length === 0) {
      return
    }

    return product.variants.find((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  // update the options when a variant is selected
  const setOptionValue = (optionId: string, value: string) => {
    setOptions((prev) => ({
      ...prev,
      [optionId]: value,
    }))
  }

  //check if the selected options produce a valid variant
  const isValidVariant = useMemo(() => {
    return product.variants?.some((v) => {
      const variantOptions = optionsAsKeymap(v.options)
      return isEqual(variantOptions, options)
    })
  }, [product.variants, options])

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString())
    const value = isValidVariant ? selectedVariant?.id : null

    if (params.get("v_id") === value) {
      return
    }

    if (value) {
      params.set("v_id", value)
    } else {
      params.delete("v_id")
    }

    router.replace(pathname + "?" + params.toString())
  }, [selectedVariant, isValidVariant])

  // check if the selected variant is in stock
  const inStock = useMemo(() => {
    // If we don't manage inventory, we can always add to cart
    if (selectedVariant && !selectedVariant.manage_inventory) {
      return true
    }

    // If we allow back orders on the variant, we can add to cart
    if (selectedVariant?.allow_backorder) {
      return true
    }

    // If there is inventory available, we can add to cart
    if (
      selectedVariant?.manage_inventory &&
      (selectedVariant?.inventory_quantity || 0) > 0
    ) {
      return true
    }

    // Otherwise, we can't add to cart
    return false
  }, [selectedVariant])

  // Highest quantity the buyer may pick for the selected variant. Null
  // means no cap: the variant does not manage inventory, or it allows
  // backorders. The cap is the variant's real inventory quantity.
  const maxQuantity = useMemo(() => {
    if (!selectedVariant) {
      return null
    }

    if (!selectedVariant.manage_inventory) {
      return null
    }

    if (selectedVariant.allow_backorder) {
      return null
    }

    return selectedVariant.inventory_quantity ?? null
  }, [selectedVariant])

  // Clamp the quantity when the selected variant changes to one with less
  // stock than the quantity already picked. Quantity never drops below 1.
  useEffect(() => {
    if (maxQuantity !== null && quantity > maxQuantity) {
      setQuantity(Math.max(1, maxQuantity))
    }
  }, [maxQuantity, quantity])

  const actionsRef = useRef<HTMLDivElement>(null)

  const inView = useIntersection(actionsRef, "0px")

  // add the selected variant to the cart
  const handleAddToCart = async () => {
    if (!selectedVariant?.id) return null

    setIsAdding(true)

    await addToCart({
      variantId: selectedVariant.id,
      quantity,
      countryCode,
    })

    trackAddToCart({
      productId: product.id,
      variantId: selectedVariant.id,
      title: product.title,
      quantity,
    })

    setIsAdding(false)

    // Confirmation: briefly show the green "Added" state, then settle
    // back. Only reached when the add worked — a failed add shows no
    // confirmation. Re-adding while it shows restarts the timer.
    setJustAdded(true)
    if (addedTimerRef.current) {
      clearTimeout(addedTimerRef.current)
    }
    addedTimerRef.current = setTimeout(() => {
      setJustAdded(false)
      addedTimerRef.current = null
    }, ADDED_CONFIRM_MS)
  }

  // Clear the confirmation timer if the component unmounts while it shows.
  useEffect(() => {
    return () => {
      if (addedTimerRef.current) {
        clearTimeout(addedTimerRef.current)
      }
    }
  }, [])

  // Fix 6 (issue #312): a single variant titled "Default" is Medusa's
  // placeholder, not a real choice — never render a selector for it.
  // (The > 1 check below already excludes single-variant products;
  // this names the brief's condition explicitly, and OptionSelect
  // suppresses a lone "Default" option value at component level too.)
  const isSingleDefaultVariant =
    product.variants?.length === 1 &&
    (product.variants[0].title ?? "").toLowerCase() === "default"

  return (
    <>
      <div className="flex flex-col gap-y-2" ref={actionsRef}>
        <div>
          {!isSingleDefaultVariant &&
            (product.variants?.length ?? 0) > 1 && (
            <div className="flex flex-col gap-y-4">
              {(product.options || []).map((option) => {
                return (
                  <div key={option.id}>
                    <OptionSelect
                      option={option}
                      current={options[option.id]}
                      updateOption={setOptionValue}
                      title={option.title ?? ""}
                      data-testid="product-options"
                      disabled={!!disabled || isAdding}
                    />
                  </div>
                )
              })}
              <Divider />
            </div>
          )}
        </div>

        <ProductPrice product={product} variant={selectedVariant} />

        <div className="flex flex-wrap gap-3 items-center">
          {selectedVariant && (
            <QuantityStepper
              quantity={quantity}
              onChange={setQuantity}
              maxQuantity={maxQuantity}
              disabled={!!disabled || isAdding || !inStock}
            />
          )}

          <Button
            onClick={handleAddToCart}
            disabled={
              !inStock ||
              !selectedVariant ||
              !!disabled ||
              isAdding ||
              !isValidVariant
            }
            variant="primary"
            className={
              justAdded
                ? "flex-1 basis-[160px] min-h-[44px] whitespace-nowrap bg-paper-accent hover:bg-paper-accent"
                : "flex-1 basis-[160px] min-h-[44px] whitespace-nowrap"
            }
            isLoading={isAdding}
            data-testid="add-product-button"
          >
            {justAdded ? (
              <>
                <CheckCircleMiniSolid className="w-4 h-4" />
                Added
              </>
            ) : !selectedVariant ? (
              "Select variant"
            ) : !inStock || !isValidVariant ? (
              "Out of stock"
            ) : (
              "Add to cart"
            )}
          </Button>
        </div>
        <MobileActions
          product={product}
          variant={selectedVariant}
          options={options}
          updateOptions={setOptionValue}
          inStock={inStock}
          handleAddToCart={handleAddToCart}
          isAdding={isAdding}
          show={!inView}
          optionsDisabled={!!disabled || isAdding}
          quantity={quantity}
          onQuantityChange={setQuantity}
          maxQuantity={maxQuantity}
        />
      </div>
    </>
  )
}
