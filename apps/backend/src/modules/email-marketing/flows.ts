/**
 * Lifecycle flow registry + the master gate.
 *
 * GATE: nothing in this module sends unless EMAIL_FLOWS_ENABLED is
 * exactly "true". It defaults OFF — scaffolding, templates and the
 * capture route can ship and store subscribers without a single
 * marketing email going to a real customer.
 *
 * Status:
 *   welcome          — implemented (workflow + subscriber trigger)
 *   abandoned-cart   — implemented (workflow + subscriber trigger)
 *   browse-abandonment / post-purchase / win-back — STUBS: templates
 *   exist in templates.ts, the workflow refuses them with a clear
 *   "stub" result, and no subscriber/job triggers them yet.
 *   TODO(flow-triggers): wire browse-abandonment to a product-view
 *   event, post-purchase to a delay after order.placed, and win-back
 *   to a scheduled job over subscribers whose metadata.flows has no
 *   activity for the chosen window — each behind this same gate.
 */
import {
  abandonedCartEmail,
  browseAbandonmentEmail,
  postPurchaseEmail,
  welcomeEmail,
  winBackEmail,
  type CartLine,
  type RenderedEmail,
} from "./templates"

export const EMAIL_FLOWS_ENABLED_ENV = "EMAIL_FLOWS_ENABLED"

export const isEmailFlowsEnabled = (): boolean =>
  process.env[EMAIL_FLOWS_ENABLED_ENV] === "true"

export type EmailFlowKey =
  | "welcome"
  | "abandoned-cart"
  | "browse-abandonment"
  | "post-purchase"
  | "win-back"

export type EmailFlowContext = {
  items?: CartLine[]
  cartUrl?: string
  productTitle?: string
  productUrl?: string
}

export type EmailFlowDefinition = {
  key: EmailFlowKey
  /** "live" flows run end-to-end; "stub" flows render but never send. */
  status: "live" | "stub"
  render: (context: EmailFlowContext) => RenderedEmail
}

export const EMAIL_FLOWS: Record<EmailFlowKey, EmailFlowDefinition> = {
  welcome: {
    key: "welcome",
    status: "live",
    render: () => welcomeEmail(),
  },
  "abandoned-cart": {
    key: "abandoned-cart",
    status: "live",
    render: (context) =>
      abandonedCartEmail({
        items: context.items ?? [],
        cartUrl: context.cartUrl,
      }),
  },
  "browse-abandonment": {
    key: "browse-abandonment",
    status: "stub",
    render: (context) =>
      browseAbandonmentEmail({
        productTitle: context.productTitle ?? "a piece in the shop",
        productUrl: context.productUrl,
      }),
  },
  "post-purchase": {
    key: "post-purchase",
    status: "stub",
    render: (context) => postPurchaseEmail({ productTitle: context.productTitle }),
  },
  "win-back": {
    key: "win-back",
    status: "stub",
    render: () => winBackEmail(),
  },
}

export const getEmailFlow = (key: string): EmailFlowDefinition | null =>
  (EMAIL_FLOWS as Record<string, EmailFlowDefinition>)[key] ?? null
