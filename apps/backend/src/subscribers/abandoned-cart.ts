/**
 * Abandoned-cart trigger (scaffolding).
 *
 * Listens for cart updates and hands off to the email-flow workflow,
 * which does the real work: gate check (EMAIL_FLOWS_ENABLED, default
 * OFF), subscriber check, one-send-per-subscriber bookkeeping, template
 * render, send via the Notification module / Resend provider.
 *
 * Honest limits of this trigger: `cart.updated` fires on every cart
 * change, so on its own it cannot tell "abandoned" from "still
 * shopping". The workflow's recordFlowSent bookkeeping caps this flow
 * at one send per subscriber, and the gate keeps it dark until a real
 * delay/quiet-period job exists.
 * TODO(flow-triggers): replace this immediate trigger with a scheduled
 * job that finds carts untouched for a set window and runs the same
 * workflow for those — do not loosen the gate to work around it.
 */
import type {
  SubscriberArgs,
  SubscriberConfig,
} from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { sendEmailFlowWorkflow } from "../workflows/email-flows"

type CartUpdatedEvent = {
  id: string
}

export default async function abandonedCartHandler({
  event: { data },
  container,
}: SubscriberArgs<CartUpdatedEvent>) {
  const cartModule = container.resolve(Modules.CART)

  try {
    const cart = await cartModule.retrieveCart(data.id, {
      relations: ["items"],
    })

    const email = (cart as any).email as string | undefined
    const items = ((cart as any).items ?? []) as {
      title?: string
      product_title?: string
      quantity?: number
    }[]

    if (!email || !items.length || (cart as any).completed_at) {
      return
    }

    await sendEmailFlowWorkflow(container).run({
      input: {
        flow: "abandoned-cart",
        to: email,
        context: {
          items: items.map((item) => ({
            title: item.title ?? item.product_title ?? "Item",
            quantity: item.quantity ?? 1,
          })),
        },
      },
    })
  } catch {
    // A reminder must never break cart updates — the workflow logs its
    // own send failures, and a missing cart here is not an error.
  }
}

export const config: SubscriberConfig = {
  event: "cart.updated",
}
