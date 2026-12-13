"use client"

import { listCartOptions } from "@lib/data/cart"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Button } from "@modules/common/components/ui"
import DeleteButton from "@modules/common/components/delete-button"
import LineItemOptions from "@modules/common/components/line-item-options"
import LineItemPrice from "@modules/common/components/line-item-price"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "@modules/products/components/thumbnail"
import ShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"
import { motion, useReducedMotion } from "framer-motion"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"

const CartDropdown = ({
  cart: cartState,
}: {
  cart?: HttpTypes.StoreCart | null
}) => {
  const [activeTimer, setActiveTimer] = useState<NodeJS.Timer | undefined>(
    undefined
  )
  const [cartDropdownOpen, setCartDropdownOpen] = useState(false)
  const [shippingOptions, setShippingOptions] = useState<
    HttpTypes.StoreCartShippingOption[]
  >([])

  const open = () => setCartDropdownOpen(true)
  const close = () => setCartDropdownOpen(false)

  // Native dialog (issue #346, Modern Web Guidance dialog and
  // navigation-drawer guides): the panel is a modal <dialog>, so the
  // browser provides the top layer, the ::backdrop, Escape dismissal,
  // focus containment, and focus return to the invoker. No role,
  // aria-modal, focus trap, inert toggling, or Escape handler is added
  // by hand -- showModal() already provides all of them. React state
  // stays the source of truth for the existing triggers (hover and the
  // timed auto-open below); this effect only mirrors that state onto
  // the dialog, and the dialog's own close event mirrors dismissal
  // (Escape, backdrop click) back into the state.
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog) {
      return
    }

    if (cartDropdownOpen && !dialog.open) {
      dialog.showModal()
    } else if (!cartDropdownOpen && dialog.open) {
      dialog.close()
    }
  }, [cartDropdownOpen])

  const totalItems =
    cartState?.items?.reduce((acc, item) => {
      return acc + item.quantity
    }, 0) || 0

  const subtotal = cartState?.subtotal ?? 0
  const itemRef = useRef<number>(totalItems || 0)

  // Reduced motion: the count pops with a scale animation below, skipped
  // entirely when the visitor prefers reduced motion — the number just
  // changes, same as before.
  const shouldReduceMotion = useReducedMotion()

  // Shipping options for the free-shipping progress bar. The dropdown
  // receives only the cart, so it loads the options itself; the nudge
  // renders nothing when no free-shipping rule exists, so a failed or
  // empty load simply hides the bar.
  useEffect(() => {
    if (!cartState?.id || !totalItems) {
      setShippingOptions([])
      return
    }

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
  }, [cartState?.id, totalItems])

  const timedOpen = () => {
    open()

    const timer = setTimeout(close, 5000)

    setActiveTimer(timer)
  }

  const openAndCancel = () => {
    if (activeTimer) {
      clearTimeout(activeTimer)
    }

    open()
  }

  // Clean up the timer when the component unmounts
  useEffect(() => {
    return () => {
      if (activeTimer) {
        clearTimeout(activeTimer)
      }
    }
  }, [activeTimer])

  const pathname = usePathname()

  // open cart dropdown when modifying the cart items, but only if we're not on the cart page
  useEffect(() => {
    if (itemRef.current !== totalItems && !pathname.includes("/cart")) {
      timedOpen()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalItems, itemRef.current])

  return (
    <div
      className="h-full z-50"
      onMouseEnter={openAndCancel}
      onMouseLeave={close}
    >
      <div className="relative h-full">
        <div className="h-full">
          <LocalizedClientLink
            className="border border-paper-border bg-paper-raised rounded-specimen px-2.5 py-1 text-[11px] font-semibold text-paper-text hover:border-paper-accent transition-colors inline-flex items-center justify-center min-h-[44px] whitespace-nowrap"
            href="/cart"
            data-testid="nav-cart-link"
            aria-haspopup="dialog"
            aria-expanded={cartDropdownOpen}
            aria-controls="cart-drawer"
          >
            Cart (
            {shouldReduceMotion ? (
              <span>{totalItems}</span>
            ) : (
              <motion.span
                key={totalItems}
                initial={{ scale: 1.3 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                className="inline-block"
              >
                {totalItems}
              </motion.span>
            )}
            )
          </LocalizedClientLink>
        </div>
        <dialog
          ref={dialogRef}
          id="cart-drawer"
          aria-labelledby="cart-drawer-title"
          className="cart-drawer bg-paper-raised border-x border-b border-paper-border w-[420px] text-paper-text"
          data-testid="nav-cart-dropdown"
          onClose={close}
          onClick={(event) => {
            // Light dismiss: a click on the dialog's own backdrop area
            // (the dialog element itself, not its content) closes it.
            if (event.target === event.currentTarget) {
              close()
            }
          }}
          onMouseMove={(event) => {
            // The modal backdrop covers the page, so the wrapper's
            // mouse-leave cannot fire while the pointer crosses it.
            // Moving onto the backdrop itself keeps the original
            // hover-away-to-close behaviour.
            if (event.target === event.currentTarget) {
              close()
            }
          }}
        >
            <div className="p-4 flex items-center justify-center">
              <h3 className="text-lg font-semibold" id="cart-drawer-title">Cart</h3>
            </div>
            {cartState && cartState.items?.length ? (
              <>
                <div className="px-4">
                  <ShippingPriceNudge
                    variant="inline"
                    cart={cartState}
                    shippingOptions={shippingOptions}
                  />
                </div>
                <div className="overflow-y-scroll max-h-[402px] px-4 grid grid-cols-1 gap-y-8 no-scrollbar p-px">
                  {cartState.items
                    .sort((a, b) => {
                      return (a.created_at ?? "") > (b.created_at ?? "")
                        ? -1
                        : 1
                    })
                    .map((item) => (
                      <div
                        className="grid grid-cols-[122px_1fr] gap-x-4"
                        key={item.id}
                        data-testid="cart-item"
                      >
                        <LocalizedClientLink
                          href={`/products/${item.product_handle}`}
                          className="w-24"
                        >
                          <Thumbnail
                            thumbnail={item.thumbnail}
                            images={item.variant?.product?.images}
                            size="square"
                          />
                        </LocalizedClientLink>
                        <div className="flex flex-col justify-between flex-1">
                          <div className="flex flex-col flex-1">
                            <div className="flex items-start justify-between">
                              <div className="flex flex-col overflow-ellipsis whitespace-nowrap mr-4 w-[180px]">
                                <h3 className="text-base overflow-hidden text-ellipsis">
                                  <LocalizedClientLink
                                    href={`/products/${item.product_handle}`}
                                    data-testid="product-link"
                                  >
                                    {item.title}
                                  </LocalizedClientLink>
                                </h3>
                                <LineItemOptions
                                  variant={item.variant}
                                  data-testid="cart-item-variant"
                                  data-value={item.variant}
                                />
                                <span
                                  data-testid="cart-item-quantity"
                                  data-value={item.quantity}
                                >
                                  Quantity: {item.quantity}
                                </span>
                              </div>
                              <div className="flex justify-end">
                                <LineItemPrice
                                  item={item}
                                  style="tight"
                                  currencyCode={cartState.currency_code}
                                />
                              </div>
                            </div>
                          </div>
                          <DeleteButton
                            id={item.id}
                            className="mt-1"
                            data-testid="cart-item-remove-button"
                          >
                            Remove
                          </DeleteButton>
                        </div>
                      </div>
                    ))}
                </div>
                <div className="p-4 flex flex-col gap-y-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-paper-text font-semibold">
                      Subtotal{" "}
                      <span className="font-normal">(excl. taxes)</span>
                    </span>
                    <span
                      className="text-lg font-semibold"
                      data-testid="cart-subtotal"
                      data-value={subtotal}
                    >
                      {convertToLocale({
                        amount: subtotal,
                        currency_code: cartState.currency_code,
                      })}
                    </span>
                  </div>
                  <LocalizedClientLink href="/cart" passHref>
                    <Button
                      className="w-full"
                      size="large"
                      data-testid="go-to-cart-button"
                    >
                      Go to cart
                    </Button>
                  </LocalizedClientLink>
                </div>
              </>
            ) : (
              <div>
                <div className="flex py-16 flex-col gap-y-4 items-center justify-center">
                  <div className="bg-gray-900 text-sm flex items-center justify-center w-6 h-6 rounded-full text-white">
                    <span>0</span>
                  </div>
                  <span>Your shopping bag is empty.</span>
                  <div>
                    <LocalizedClientLink href="/store">
                      <>
                        <span className="sr-only">Go to all products page</span>
                        <Button onClick={close}>Explore products</Button>
                      </>
                    </LocalizedClientLink>
                  </div>
                </div>
              </div>
            )}
        </dialog>
      </div>
    </div>
  )
}

export default CartDropdown
