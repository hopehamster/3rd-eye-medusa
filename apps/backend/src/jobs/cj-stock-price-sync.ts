/**
 * CJ stock/price sync.
 * Runs the cj-fulfillment module's stock/price sync every 6 hours —
 * compares CJ price + stock against Medusa variant prices and inventory
 * for every variant tagged with metadata.cj_vid, and logs drift.
 *
 * CJ_DRY_RUN (default true) gates ALL writes: with dry-run on this job
 * only logs what it would change. See modules/cj-fulfillment/sync.ts.
 */
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import * as Sentry from "@sentry/node"
import { runCJStockPriceSync } from "../modules/cj-fulfillment/sync"

export default async function cjStockPriceSyncJob(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  logger.info("CJ stock/price sync job: starting")
  try {
    const result = await runCJStockPriceSync(container)
    logger.info(
      `CJ stock/price sync job: done — checked=${result.checked} price_drift=${result.priceDrift} stock_drift=${result.stockDrift} removals=${result.removals} applied=${result.applied} dry_run=${result.dryRun}`
    )
  } catch (e) {
    logger.error(`CJ stock/price sync job failed: ${(e as Error).message}`)
    // Report to Sentry so silent sync failures alert us.
    Sentry.captureException(e)
  }
}

export const config = {
  name: "cj-stock-price-sync",
  schedule: "0 */6 * * *",
}
