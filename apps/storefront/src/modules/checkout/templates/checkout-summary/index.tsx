import { Heading } from "@modules/common/components/ui"

import ItemsPreviewTemplate from "@modules/cart/templates/preview"
import DiscountCode from "@modules/checkout/components/discount-code"
import CartTotals from "@modules/common/components/cart-totals"
import Divider from "@modules/common/components/divider"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"

const CheckoutSummary = ({ cart }: { cart: HttpTypes.StoreCart }) => {
  return (
    <div className="sticky top-0 flex flex-col-reverse small:flex-col gap-y-8 py-8 small:py-0 ">
      <div className="w-full bg-paper-surface flex flex-col rounded-specimen border border-paper-borderSoft px-6 py-6">
        <Divider className="my-6 small:hidden" />
        <Heading
          level="h2"
          className="flex flex-row text-3xl items-baseline"
        >
          In your Cart
        </Heading>
        <Divider className="my-6" />
        <CartTotals totals={cart} />
        <ItemsPreviewTemplate cart={cart} />
        <div className="my-6">
          <DiscountCode cart={cart} />
        </div>
        <Divider className="my-6" />
        <div data-testid="checkout-summary-trust" className="font-humanist">
          <p className="text-sm font-semibold text-paper-text">
            Secure checkout, payments processed by Stripe
          </p>
          <p className="mt-2 text-sm leading-relaxed text-paper-muted">
            Orders dispatch in 1–3 business days. Transit after dispatch:
            5–12 business days in the US, 7–15 in the EU, and 10–20 for the
            rest of the world.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-paper-muted">
            30-day returns from delivery. Return postage is on you unless
            the item arrived damaged, faulty, or not as described — then it
            is on us. Refunds are processed within 5–10 business days after
            a return arrives. See the{" "}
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
    </div>
  )
}

export default CheckoutSummary
