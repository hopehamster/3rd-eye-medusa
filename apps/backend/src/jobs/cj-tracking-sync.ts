/**
 * CJ tracking sync.
 * Runs the cj-fulfillment module's tracking sync every 30 minutes —
 * polls CJ for tracking numbers on fulfilled CJ orders and writes them
 * onto the Medusa fulfillments (which fires the customer shipping email
 * via the existing shipment-created subscriber).
 *
 * CJ_DRY_RUN (default true) gates ALL writes: with dry-run on this job
 * only logs what it would write. See modules/cj-fulfillment/sync.ts.
 */
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import * as Sentry from "@sentry/node"
import { runCJTrackingSync } from "../modules/cj-fulfillment/sync"

export default async function cjTrackingSyncJob(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  logger.info("CJ tracking sync job: starting")
  try {
    const result = await runCJTrackingSync(container)
    logger.info(
      `CJ tracking sync job: done — checked=${result.checked} pending=${result.pending} updated=${result.updated} dry_run=${result.dryRun}`
    )
  } catch (e) {
    logger.error(`CJ tracking sync job failed: ${(e as Error).message}`)
    // Report to Sentry so silent sync failures alert us.
    Sentry.captureException(e)
  }
}

export const config = {
  name: "cj-tracking-sync",
  schedule: "*/30 * * * *",
}
