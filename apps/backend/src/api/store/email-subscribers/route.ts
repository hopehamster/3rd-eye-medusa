import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { EMAIL_MARKETING_MODULE } from "../../../modules/email-marketing"
import type EmailMarketingModuleService from "../../../modules/email-marketing/service"
import { EMAIL_SUBSCRIBER_SOURCES } from "../../../modules/email-marketing/service"
import { sendEmailFlowWorkflow } from "../../../workflows/email-flows"

/**
 * POST /store/email-subscribers
 * Body: { email: string, source?: "footer" | "oracle" | "ritual-builder" }
 *
 * The one public email-capture endpoint, used by the footer form and the
 * Oracle / Ritual Builder capture form. Stores the subscriber in the
 * email-marketing module (idempotent — re-subscribing returns the same
 * record) and kicks off the welcome flow. The welcome email itself only
 * sends when EMAIL_FLOWS_ENABLED=true (default OFF — see
 * modules/email-marketing/flows.ts); subscribing always succeeds either
 * way, so capture can ship before any flow is switched on.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as { email?: unknown; source?: unknown }
  const email = typeof body.email === "string" ? body.email.trim() : ""
  const source =
    typeof body.source === "string" &&
    (EMAIL_SUBSCRIBER_SOURCES as readonly string[]).includes(body.source)
      ? (body.source as (typeof EMAIL_SUBSCRIBER_SOURCES)[number])
      : "footer"

  // Deliberately small validation: one @, a dot in the domain, no spaces.
  // The address is only ever stored and (behind the gate) mailed by our
  // own flows — it is never handed to a third-party list.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    res.status(400).json({ error: "A valid email address is required." })
    return
  }

  try {
    const marketing = req.scope.resolve(
      EMAIL_MARKETING_MODULE
    ) as unknown as EmailMarketingModuleService
    const subscriber = await marketing.subscribe(email, source)

    // Welcome flow: best-effort, and a no-op while the gate is off.
    try {
      await sendEmailFlowWorkflow(req.scope).run({
        input: { flow: "welcome", to: subscriber.email },
      })
    } catch (flowErr) {
      const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
      logger.error(
        `[email-marketing] welcome flow failed for subscriber ${subscriber.id}: ${(flowErr as Error).message}`
      )
    }

    res.status(201).json({ ok: true, subscriber: { id: subscriber.id } })
  } catch (e) {
    const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
    logger.error(`[email-marketing] subscribe failed: ${(e as Error).message}`)
    res.status(500).json({ error: "Could not subscribe right now." })
  }
}
