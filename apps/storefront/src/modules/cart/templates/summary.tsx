"use client"

import { Button, Heading } from "@modules/common/components/ui"

import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import DiscountCode from "@modules/checkout/components/discount-code"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { listCartOptions } from "@lib/data/cart"
import { MotionConfig } from "framer-motion"
import ShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"
import { trackBeginCheckout } from "@lib/analytics"
import { HttpTypes } from "@medusajs/types"
import { useEffect, useState } from "react"

type SummaryProps = {
  cart: HttpTypes.StoreCart
}

function getCheckoutStep(cart: HttpTypes.StoreCart) {
  if (!cart?.shipping_address?.address_1 || !cart.email) {
    return "address"
  } else if (cart?.shipping_methods?.length === 0) {
    return "delivery"
  } else {
    return "payment"
  }
}

const Summary = ({ cart }: SummaryProps) => {
  const step = getCheckoutStep(cart)
  const [shippingOptions, setShippingOptions] = useState<
    HttpTypes.StoreCartShippingOption[]
  >([])

  // Shipping options for the free-shipping progress bar. The summary
  // receives only the cart, so it loads the options itself; the nudge
  // renders nothing when no free-shipping rule exists, so a failed or
  // empty load simply hides the bar.
  useEffect(() => {
    let cancelled = false

    listCartOptions()
      .then(({ shipping_options }) => {
        if (!cancelled) {
          setShippingOptions(shipping_options ?? [])
        }
      })
      .catch(() => {
        if (!cancelled) {
          setShippingOptions([])
        }
      })

    return () => {
      cancelled = true
    }
  }, [cart.id])

  const handleBeginCheckout = () => {
    trackBeginCheckout({
      cartId: cart.id,
      itemCount:
        cart.items?.reduce((sum, item) => sum + (item.quantity ?? 0), 0) ?? 0,
      total: cart.total,
      currency: cart.currency_code,
    })
  }

  return (
    <div className="flex flex-col gap-y-4">
      <Heading level="h2" className="text-[2rem] leading-[2.75rem]">
        Summary
      </Heading>
      <ShippingPriceNudge
        variant="inline"
        cart={cart}
        shippingOptions={shippingOptions}
      />
      <DiscountCode cart={cart} />
      <Divider />
      {/* Reduced-motion context for the summary subtree (issue #223):
          the cart-total tick honours the user's preference. */}
      <MotionConfig reducedMotion="user">
        <CartTotals totals={cart} />
      </MotionConfig>
      <LocalizedClientLink
        href={"/checkout?step=" + step}
        data-testid="checkout-button"
        onClick={handleBeginCheckout}
      >
        <Button className="w-full h-10">Go to checkout</Button>
      </LocalizedClientLink>
      {/* Arrival estimate and returns terms, in plain text. The shipping
          options loaded above carry prices for the free-shipping nudge,
          not transit times, so no per-option estimate is shown here —
          only the approved policy ranges from the shipping page. The
          Shipping line in CartTotals above is the cart's shipping total
          so far; the exact shipping cost is confirmed at checkout. */}
      <div data-testid="cart-summary-trust" className="font-humanist">
        <p className="text-sm leading-relaxed text-paper-muted">
          Shipping is calculated at checkout and shown before you pay.
          Orders dispatch in 1–3 business days. Transit after dispatch:
          5–12 business days in the US, 7–15 in the EU, and 10–20 for the
          rest of the world.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-paper-muted">
          30-day returns from delivery. Return postage is on you unless the
          item arrived damaged, faulty, or not as described — then it is on
          us. Refunds are processed within 5–10 business days after a return
          arrives. See the{" "}
          <LocalizedClientLink
            href="/shipping"
            className="underline decoration-paper-border underline-offset-4 hover:text-paper-accent transition-colors"
          >
            shipping page
          </LocalizedClientLink>{" "}
          and the{" "}
          <LocalizedClientLink
            href="/returns"
            className="underline decoration-paper-border underline-offset-4 hover:text-paper-accent transition-colors"
          >
            returns page
          </LocalizedClientLink>
          .
        </p>
      </div>
    </div>
  )
}

export default Summary
