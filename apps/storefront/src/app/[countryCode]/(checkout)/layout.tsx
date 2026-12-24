import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ChevronDown from "@modules/common/icons/chevron-down"

// Payment marks are plain text chips, not brand assets: they name the
// card networks Stripe accepts for the card payment offered at checkout
// (see the payment step). No external logos are loaded for this.
const PAYMENT_MARKS = ["Visa", "Mastercard", "American Express", "Discover"]

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="w-full bg-paper-bg text-paper-text relative small:min-h-screen">
      <div className="h-16 bg-paper-bg border-b border-paper-border">
        <nav className="flex h-full items-center content-container justify-between">
          <LocalizedClientLink
            href="/cart"
            className="text-sm font-semibold text-paper-text flex items-center gap-x-2 uppercase flex-1 basis-0"
            data-testid="back-to-cart-link"
          >
            <ChevronDown className="rotate-90" size={16} />
            <span className="mt-px hidden small:block text-sm font-medium text-paper-muted hover:text-paper-text ">
              Back to shopping cart
            </span>
            <span className="mt-px block small:hidden text-sm font-medium text-paper-muted hover:text-paper-text">
              Back
            </span>
          </LocalizedClientLink>
          <LocalizedClientLink
            href="/"
            className="text-xl font-semibold text-paper-muted hover:text-paper-text uppercase"
            data-testid="store-link"
          >
            3rd Eye Supply
          </LocalizedClientLink>
          <div className="flex-1 basis-0" />
        </nav>
      </div>
      <div className="relative" data-testid="checkout-container">{children}</div>
      <div className="py-6 w-full flex justify-center px-6">
        <div
          data-testid="checkout-trust-footer"
          className="w-full max-w-3xl rounded-specimen border border-paper-border bg-paper-surface px-6 py-5 text-center font-humanist"
        >
          <p className="text-sm font-semibold text-paper-text">
            Secure checkout
          </p>
          <p className="mt-1 text-sm leading-relaxed text-paper-muted">
            Payments are processed by Stripe. Your card details go to Stripe
            and are never stored on our servers.
          </p>
          <div
            aria-label="Accepted payment methods"
            className="mt-3 flex flex-wrap items-center justify-center gap-2"
          >
            {PAYMENT_MARKS.map((mark) => (
              <span
                key={mark}
                className="rounded border border-paper-border px-2 py-1 text-xs font-semibold uppercase tracking-wide text-paper-muted"
              >
                {mark}
              </span>
            ))}
          </div>
          <p className="mt-3 text-sm leading-relaxed text-paper-muted">
            Orders dispatch in 1–3 business days. 30-day returns from
            delivery. Full terms on the{" "}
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
