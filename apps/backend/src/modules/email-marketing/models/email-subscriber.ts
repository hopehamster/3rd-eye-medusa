import { model } from "@medusajs/framework/utils"

/**
 * One email-capture subscriber (footer / Oracle / Ritual Builder forms).
 *
 * Stores only what the capture forms collect: the address, where it was
 * captured, and its status. Flow-send bookkeeping lives in `metadata`
 * (e.g. { flows: { welcome: "<iso date>" } }) so the flow runner can stay
 * idempotent without a second table.
 *
 * Do NOT declare createdAt/updatedAt here — Medusa manages those columns
 * itself (see the note on the Oracle module's ExpertUserProfile model).
 */
export const EmailSubscriber = model.define("email_subscriber", {
  id: model.id().primaryKey(),
  email: model.text(),
  /** footer | oracle | ritual-builder | storefront (free-form, validated in the route) */
  source: model.text().default("footer"),
  /** subscribed | unsubscribed */
  status: model.text().default("subscribed"),
  metadata: model.json().default({}),
})

export default EmailSubscriber
