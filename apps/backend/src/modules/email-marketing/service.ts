import { MedusaService } from "@medusajs/framework/utils"
import EmailSubscriber from "./models/email-subscriber"

/** Sources the public capture route accepts. Anything else is rejected. */
export const EMAIL_SUBSCRIBER_SOURCES = [
  "footer",
  "oracle",
  "ritual-builder",
] as const

export type EmailSubscriberSource = (typeof EMAIL_SUBSCRIBER_SOURCES)[number]

const normalizeEmail = (email: string): string => email.trim().toLowerCase()

class EmailMarketingModuleService extends MedusaService({
  EmailSubscriber,
}) {
  /** The subscriber with this address, or null. Lookup is case-insensitive. */
  async findByEmail(email: string) {
    const [subscriber] = await this.listEmailSubscribers(
      { email: normalizeEmail(email) },
      { take: 1 }
    )
    return subscriber ?? null
  }

  /**
   * Idempotent subscribe: an existing address is returned as-is (and
   * re-activated if it had unsubscribed); a new address is created.
   * Never creates a duplicate row for the same address.
   */
  async subscribe(email: string, source: EmailSubscriberSource) {
    const normalized = normalizeEmail(email)
    const existing = await this.findByEmail(normalized)
    if (existing) {
      if (existing.status !== "subscribed") {
        await this.updateEmailSubscribers({
          id: existing.id,
          status: "subscribed",
        })
        return this.retrieveEmailSubscriber(existing.id)
      }
      return existing
    }
    return this.createEmailSubscribers({
      email: normalized,
      source,
      status: "subscribed",
    })
  }

  /** Record that a flow was sent, in the subscriber's metadata blob. */
  async recordFlowSent(subscriberId: string, flow: string): Promise<void> {
    const subscriber = await this.retrieveEmailSubscriber(subscriberId)
    const metadata = (subscriber.metadata ?? {}) as Record<string, unknown>
    const flows = (metadata.flows ?? {}) as Record<string, string>
    flows[flow] = new Date().toISOString()
    await this.updateEmailSubscribers({
      id: subscriberId,
      metadata: { ...metadata, flows },
    })
  }

  /** True when this flow has already been recorded for the subscriber. */
  async hasFlowBeenSent(subscriberId: string, flow: string): Promise<boolean> {
    const subscriber = await this.retrieveEmailSubscriber(subscriberId)
    const metadata = (subscriber.metadata ?? {}) as Record<string, unknown>
    const flows = (metadata.flows ?? {}) as Record<string, string>
    return typeof flows[flow] === "string"
  }
}

export default EmailMarketingModuleService
