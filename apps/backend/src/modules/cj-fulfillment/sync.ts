/**
 * Phase 4 syncs for the CJ fulfillment module.
 *
 * Two scheduled jobs (src/jobs/cj-stock-price-sync.ts and
 * src/jobs/cj-tracking-sync.ts) call into this file; the jobs are thin
 * wrappers in the same shape as src/jobs/cj-product-discovery.ts.
 *
 * Safety — the same rule as the provider itself:
 * - CJ_DRY_RUN is ON unless it is explicitly "false" (the exact expression
 *   medusa-config.ts and service.ts use). While dry-run is on, both syncs
 *   only READ from CJ and Medusa and log what they WOULD change, with both
 *   the CJ value and the Medusa value on the line. Nothing is written.
 * - With dry-run off, every write is per variant / per fulfillment and
 *   wrapped in its own try/catch: one bad row never aborts the run and
 *   never takes the other rows down with it.
 * - CJ code 1602002 ("removed from shelves") is a removal SIGNAL only.
 *   It is logged as such and counted; this module never unpublishes.
 *   Unpublishing stays with Store Ops' guarded route.
 *
 * CJ rate limit: CJ allows roughly 1 request/second and answers 1600200
 * otherwise (see scripts/map-cj-vids.ts), so CJ calls here are throttled
 * and rate-limit errors are retried with backoff, mirroring the scripts.
 */
import type {
  IProductModuleService,
  Logger,
  MedusaContainer,
} from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createShipmentWorkflow } from "@medusajs/medusa/core-flows"
import { CJClient } from "./cj-client"
import {
  CJ_REMOVED_FROM_SHELVES_CODE,
  type CJOrderDetail,
  type CJStockPriceSyncResult,
  type CJTrackingSyncResult,
} from "./types"

/** Dry-run is the default and stays on unless explicitly turned off. */
export function isCJDryRun(): boolean {
  return process.env.CJ_DRY_RUN !== "false"
}

/**
 * Retail pricing rule, mirroring scripts/cj-import-products.ts:
 * CJ cost x 2.5, EUR at 0.92 of USD.
 */
export const CJ_PRICE_MARKUP = 2.5
export const CJ_EUR_RATE = 0.92

const round2 = (n: number) => Math.round(n * 100) / 100

export function expectedRetailPrices(cjSellPriceUsd: number): {
  usd: number
  eur: number
} {
  return {
    usd: round2(cjSellPriceUsd * CJ_PRICE_MARKUP),
    eur: round2(cjSellPriceUsd * CJ_PRICE_MARKUP * CJ_EUR_RATE),
  }
}

/**
 * Medusa prices in this catalogue exist in two representations: the
 * discovery workflow writes major units (19.99) while cj-import-products
 * writes its money() helper (1999). A price counts as matching when it
 * equals the expected value in either representation, so the sync does
 * not "fix" a representation it was not asked to change. Drift lines log
 * the raw Medusa amount either way.
 */
function priceMatches(medusaAmount: number, expected: number): boolean {
  return medusaAmount === expected || medusaAmount === Math.round(expected * 100)
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const isRateLimitError = (e: unknown) =>
  /Too Many Requests|QPS|429|1600200/i.test((e as Error)?.message ?? "")

const isRemovedFromShelvesError = (e: unknown) =>
  ((e as Error)?.message ?? "").includes(CJ_REMOVED_FROM_SHELVES_CODE)

/** Throttled CJ call with rate-limit retry, mirroring the CJ scripts. */
async function throttled<T>(fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const out = await fn()
      await sleep(1100)
      return out
    } catch (e) {
      lastErr = e
      if (!isRateLimitError(e)) break
      await sleep(1200 * attempt)
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr))
}

function makeClient(logger: Logger): CJClient {
  return new CJClient(
    { apiKey: process.env.CJ_API_KEY, email: process.env.CJ_EMAIL },
    logger
  )
}

type QueryLike = {
  graph: (q: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: Record<string, any>[] }>
}

/** Narrow views of the core module services this file writes through. */
interface PricingLike {
  upsertPriceSets: (data: {
    id: string
    prices: { id: string; amount: number }[]
  }) => Promise<unknown>
}
interface InventoryLike {
  listInventoryLevels: (selector: {
    inventory_item_id: string[]
  }) => Promise<
    {
      id: string
      inventory_item_id: string
      location_id: string
      stocked_quantity?: number | null
      reserved_quantity?: number | null
    }[]
  >
  updateInventoryLevels: (updates: {
    id: string
    inventory_item_id: string
    location_id: string
    stocked_quantity: number
  }) => Promise<unknown>
}
interface FulfillmentLike {
  updateFulfillment: (
    id: string,
    data: { data?: Record<string, unknown> }
  ) => Promise<unknown>
}

// ---------------------------------------------------------------------------
// Stock / price sync
// ---------------------------------------------------------------------------

interface VariantRow {
  id: string
  metadata?: Record<string, unknown> | null
  prices?: {
    id: string
    amount?: number | string | null
    currency_code?: string | null
  }[]
  inventory_items?: { inventory_item_id: string }[]
}

interface ProductRow {
  id: string
  title?: string | null
  metadata?: Record<string, unknown> | null
  variants?: VariantRow[]
}

interface SyncTarget {
  productId: string
  cjPid: string
  variant: VariantRow
  cjVid: string
}

export async function runCJStockPriceSync(
  container: MedusaContainer
): Promise<CJStockPriceSyncResult> {
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve<QueryLike>(ContainerRegistrationKeys.QUERY)
  const dryRun = isCJDryRun()
  const result: CJStockPriceSyncResult = {
    dryRun,
    checked: 0,
    priceDrift: 0,
    stockDrift: 0,
    removals: 0,
    applied: 0,
    skipped: 0,
    failed: 0,
  }

  const client = makeClient(logger)

  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "metadata",
      "variants.id",
      "variants.metadata",
      "variants.prices.id",
      "variants.prices.amount",
      "variants.prices.currency_code",
      "variants.inventory_items.inventory_item_id",
    ],
  })
  const products = (data ?? []) as ProductRow[]

  // Targets: variants tagged with cj_vid. The CJ product id lives on the
  // product metadata (cj-import-products / discovery) and may also be on
  // the variant metadata (module index doc). Without a pid there is no
  // CJ price/stock to fetch — the existing client is pid-based — so those
  // variants are logged and skipped, never guessed at.
  const targets: SyncTarget[] = []
  for (const product of products) {
    for (const variant of product.variants ?? []) {
      const cjVid = variant.metadata?.cj_vid
      if (typeof cjVid !== "string" || !cjVid) continue
      const cjPidRaw = product.metadata?.cj_pid ?? variant.metadata?.cj_pid
      if (typeof cjPidRaw !== "string" || !cjPidRaw) {
        result.skipped++
        logger.warn(
          `CJ stock/price sync: variant=${variant.id} cj_vid=${cjVid} has no cj_pid — skipping (cannot fetch CJ price/stock without it)`
        )
        continue
      }
      targets.push({ productId: product.id, cjPid: cjPidRaw, variant, cjVid })
    }
  }
  // Deterministic order: product id, then variant id.
  targets.sort(
    (a, b) =>
      a.productId.localeCompare(b.productId) ||
      a.variant.id.localeCompare(b.variant.id)
  )

  // Medusa stock per variant, via inventory levels (pattern from
  // workflows/oracle-consultation.ts). CJ-imported variants mostly run
  // manage_inventory=false with no inventory items; those are reported
  // as medusa_stock=untracked and are never written.
  const inventory = container.resolve<InventoryLike>(Modules.INVENTORY)
  const allItemIds = [
    ...new Set(
      targets.flatMap((t) =>
        (t.variant.inventory_items ?? []).map((i) => i.inventory_item_id)
      )
    ),
  ]
  const levels = allItemIds.length
    ? await inventory.listInventoryLevels({ inventory_item_id: allItemIds })
    : []
  const levelsByItem = new Map<string, typeof levels>()
  for (const lvl of levels) {
    const arr = levelsByItem.get(lvl.inventory_item_id) ?? []
    arr.push(lvl)
    levelsByItem.set(lvl.inventory_item_id, arr)
  }
  const medusaStockFor = (variant: VariantRow): number | null => {
    const items = variant.inventory_items ?? []
    if (items.length === 0) return null
    let total = 0
    for (const item of items) {
      for (const lvl of levelsByItem.get(item.inventory_item_id) ?? []) {
        total += lvl.stocked_quantity ?? 0
      }
    }
    return total
  }

  // CJ product data is fetched once per product, not once per variant.
  const pids = [...new Set(targets.map((t) => t.cjPid))].sort()
  const cjByPid = new Map<
    string,
    { sellPriceByVid: Map<string, number>; stockTotal: number }
  >()
  for (const pid of pids) {
    try {
      const detail = await throttled(() => client.getProduct(pid))
      const sellPriceByVid = new Map<string, number>()
      for (const v of detail.variants ?? []) {
        const price = Number(v.variantSellPrice ?? NaN)
        if (v.vid && Number.isFinite(price)) sellPriceByVid.set(v.vid, price)
      }
      // Stock is product-level in the existing client (getInventoryByPid):
      // the sum of totalInventoryNum across warehouses. CJ exposes no
      // per-variant stock through the methods this module already uses,
      // so every variant of the product is compared against this total.
      const inv = await throttled(() => client.getInventory(pid))
      const stockTotal = inv.reduce(
        (sum, i) => sum + (i.totalInventoryNum ?? i.cjInventoryNum ?? 0),
        0
      )
      cjByPid.set(pid, { sellPriceByVid, stockTotal })
    } catch (e) {
      if (isRemovedFromShelvesError(e)) {
        // Removal signal ONLY. Log it where Store Ops will see it; do
        // not unpublish from here — that is Store Ops' guarded route.
        result.removals++
        logger.warn(
          `CJ stock/price sync: REMOVAL SIGNAL cj_pid=${pid} cj_code=${CJ_REMOVED_FROM_SHELVES_CODE} — CJ reports this product removed from shelves. NOT unpublishing here; unpublishing stays with Store Ops' guarded route.`
        )
      } else {
        result.failed++
        logger.warn(
          `CJ stock/price sync: CJ lookup failed for cj_pid=${pid}: ${(e as Error).message}`
        )
      }
    }
  }

  const productModule =
    container.resolve<IProductModuleService>(Modules.PRODUCT)
  const pricing = container.resolve<PricingLike>(Modules.PRICING)

  for (const target of targets) {
    const cj = cjByPid.get(target.cjPid)
    if (!cj) {
      // Product-level failure (incl. removal) already logged above.
      result.skipped++
      continue
    }
    result.checked++

    const cjSellPrice = cj.sellPriceByVid.get(target.cjVid)
    const expected =
      cjSellPrice !== undefined ? expectedRetailPrices(cjSellPrice) : null
    const medusaUsd = (target.variant.prices ?? []).find(
      (p) => (p.currency_code ?? "").toLowerCase() === "usd"
    )
    const medusaEur = (target.variant.prices ?? []).find(
      (p) => (p.currency_code ?? "").toLowerCase() === "eur"
    )
    const medusaUsdAmount =
      medusaUsd?.amount != null ? Number(medusaUsd.amount) : null
    const medusaEurAmount =
      medusaEur?.amount != null ? Number(medusaEur.amount) : null

    const usdDrift =
      expected !== null &&
      medusaUsdAmount !== null &&
      !priceMatches(medusaUsdAmount, expected.usd)
    const eurDrift =
      expected !== null &&
      medusaEurAmount !== null &&
      !priceMatches(medusaEurAmount, expected.eur)
    const priceDrift = usdDrift || eurDrift
    if (priceDrift) result.priceDrift++

    const medusaStock = medusaStockFor(target.variant)
    const stockDrift = medusaStock !== null && medusaStock !== cj.stockTotal
    if (stockDrift) result.stockDrift++

    // One deterministic line per variant, both sides of every comparison.
    logger.info(
      `CJ stock/price sync${dryRun ? " DRY RUN" : ""}: variant=${target.variant.id} cj_vid=${target.cjVid} cj_pid=${target.cjPid} ` +
        `cj_sell_price_usd=${cjSellPrice ?? "unknown"} medusa_price_usd=${medusaUsdAmount ?? "none"} expected_price_usd=${expected?.usd ?? "unknown"} ` +
        `medusa_price_eur=${medusaEurAmount ?? "none"} expected_price_eur=${expected?.eur ?? "unknown"} price_drift=${priceDrift} ` +
        `cj_stock=${cj.stockTotal} medusa_stock=${medusaStock ?? "untracked"} stock_drift=${stockDrift}`
    )

    if (dryRun) {
      if (priceDrift || stockDrift) {
        logger.info(
          `CJ stock/price sync DRY RUN: would update variant=${target.variant.id} (price_drift=${priceDrift} stock_drift=${stockDrift}) — nothing changed`
        )
      }
      continue
    }
    if (!priceDrift && !stockDrift) continue

    // Live path: guarded per variant — a failure on this variant is
    // logged and counted, and the run moves on to the next variant.
    try {
      let wrote = false

      if (priceDrift && expected) {
        // Price set id via the product module, the pattern the discovery
        // workflow uses (relations: ["price_set"]).
        const [variantWithPriceSet] = await productModule.listProductVariants(
          { id: target.variant.id },
          { relations: ["price_set"] }
        )
        const priceSetId = (
          variantWithPriceSet as unknown as {
            price_set?: { id?: string }
          } | undefined
        )?.price_set?.id
        if (!priceSetId) {
          logger.warn(
            `CJ stock/price sync: variant=${target.variant.id} has no price set — price not updated`
          )
        } else {
          const priceUpdates: { id: string; amount: number }[] = []
          if (usdDrift && medusaUsd) {
            priceUpdates.push({ id: medusaUsd.id, amount: expected.usd })
          }
          if (eurDrift && medusaEur) {
            priceUpdates.push({ id: medusaEur.id, amount: expected.eur })
          }
          if (priceUpdates.length > 0) {
            await pricing.upsertPriceSets({
              id: priceSetId,
              prices: priceUpdates,
            })
            wrote = true
            logger.info(
              `CJ stock/price sync: updated prices for variant=${target.variant.id}: ${priceUpdates
                .map((p) => `${p.id} -> ${p.amount}`)
                .join(", ")}`
            )
          }
        }
      }

      if (stockDrift) {
        // Only write stock when the mapping is unambiguous: exactly one
        // inventory item with exactly one level. CJ stock is a product
        // total; writing it onto several levels would multiply it.
        const items = target.variant.inventory_items ?? []
        const itemLevels =
          items.length === 1
            ? levelsByItem.get(items[0].inventory_item_id) ?? []
            : []
        if (items.length === 1 && itemLevels.length === 1) {
          const lvl = itemLevels[0]
          await inventory.updateInventoryLevels({
            id: lvl.id,
            inventory_item_id: lvl.inventory_item_id,
            location_id: lvl.location_id,
            stocked_quantity: cj.stockTotal,
          })
          wrote = true
          logger.info(
            `CJ stock/price sync: updated stock for variant=${target.variant.id}: ${lvl.stocked_quantity ?? 0} -> ${cj.stockTotal}`
          )
        } else {
          logger.warn(
            `CJ stock/price sync: variant=${target.variant.id} stock drift not applied — needs exactly 1 inventory item with 1 level (found ${items.length} items, ${itemLevels.length} levels); CJ stock is a product-level total`
          )
        }
      }

      if (wrote) result.applied++
    } catch (e) {
      result.failed++
      logger.error(
        `CJ stock/price sync: update failed for variant=${target.variant.id}: ${(e as Error).message}`
      )
    }
  }

  logger.info(
    `CJ stock/price sync: done — checked=${result.checked} price_drift=${result.priceDrift} stock_drift=${result.stockDrift} removals=${result.removals} applied=${result.applied} skipped=${result.skipped} failed=${result.failed} dry_run=${result.dryRun}`
  )
  return result
}

// ---------------------------------------------------------------------------
// Tracking sync
// ---------------------------------------------------------------------------

interface FulfillmentRow {
  id: string
  provider_id?: string | null
  data?: Record<string, unknown> | null
  shipped_at?: string | Date | null
  labels?: { tracking_number?: string | null }[]
  order?: { id?: string } | null
}

interface TrackingTarget {
  fulfillmentId: string
  cjOrderId: string
  existingData: Record<string, unknown>
  alreadyShipped: boolean
}

export async function runCJTrackingSync(
  container: MedusaContainer
): Promise<CJTrackingSyncResult> {
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve<QueryLike>(ContainerRegistrationKeys.QUERY)
  const dryRun = isCJDryRun()
  const result: CJTrackingSyncResult = {
    dryRun,
    checked: 0,
    pending: 0,
    updated: 0,
    noFulfillment: 0,
    skipped: 0,
    failed: 0,
  }

  const client = makeClient(logger)

  const targets = new Map<string, TrackingTarget>()
  const addTarget = (f: FulfillmentRow, cjOrderId: string) => {
    if (targets.has(f.id)) return
    const hasTracking = (f.labels ?? []).some((l) => l.tracking_number)
    if (hasTracking) {
      result.skipped++
      logger.info(
        `CJ tracking sync: fulfillment=${f.id} already has a tracking number — skipping`
      )
      return
    }
    targets.set(f.id, {
      fulfillmentId: f.id,
      cjOrderId,
      existingData: f.data ?? {},
      alreadyShipped: Boolean(f.shipped_at),
    })
  }

  // Source 1: fulfillments the provider created — createFulfillment
  // stores the CJ order id on the fulfillment's data.
  const { data: fulfillmentData } = await query.graph({
    entity: "fulfillment",
    fields: [
      "id",
      "provider_id",
      "data",
      "shipped_at",
      "labels.tracking_number",
      "order.id",
    ],
  })
  for (const f of (fulfillmentData ?? []) as FulfillmentRow[]) {
    const cjOrderId = f.data?.cj_order_id
    if (typeof cjOrderId === "string" && cjOrderId) {
      addTarget(f, cjOrderId)
    }
  }

  // Source 2: orders the cj-fulfill-order script placed — it records the
  // CJ order id on the ORDER's metadata (metadata.cj_order_id, or
  // metadata.cj_fulfillment.cj_order_id), not on a fulfillment. If the
  // order has a Medusa fulfillment, tracking belongs on it; if it has
  // none, there is nothing to write to and that is logged, not hidden.
  const { data: orderData } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "metadata",
      "fulfillments.id",
      "fulfillments.data",
      "fulfillments.shipped_at",
      "fulfillments.labels.tracking_number",
    ],
  })
  for (const order of (orderData ?? []) as Record<string, any>[]) {
    const nested = (order.metadata?.cj_fulfillment ?? {}) as Record<
      string,
      unknown
    >
    const cjOrderId =
      typeof order.metadata?.cj_order_id === "string"
        ? (order.metadata.cj_order_id as string)
        : typeof nested.cj_order_id === "string"
          ? (nested.cj_order_id as string)
          : null
    if (!cjOrderId) continue
    const fulfillments = (order.fulfillments ?? []) as FulfillmentRow[]
    if (fulfillments.length === 0) {
      result.noFulfillment++
      logger.warn(
        `CJ tracking sync: order=${order.id} cj_order_id=${cjOrderId} has no Medusa fulfillment — tracking cannot be written`
      )
      continue
    }
    for (const f of fulfillments) {
      addTarget(f, cjOrderId)
    }
  }

  const sorted = [...targets.values()].sort((a, b) =>
    a.fulfillmentId.localeCompare(b.fulfillmentId)
  )

  const fulfillmentModule = container.resolve<FulfillmentLike>(
    Modules.FULFILLMENT
  )

  for (const target of sorted) {
    result.checked++
    let detail: CJOrderDetail
    try {
      detail = await throttled(() => client.getOrderDetail(target.cjOrderId))
    } catch (e) {
      result.failed++
      logger.warn(
        `CJ tracking sync: CJ lookup failed for cj_order_id=${target.cjOrderId} (fulfillment=${target.fulfillmentId}): ${(e as Error).message}`
      )
      continue
    }

    const trackingNumber = detail.trackingNumber?.trim()
    if (!trackingNumber) {
      result.pending++
      logger.info(
        `CJ tracking sync: fulfillment=${target.fulfillmentId} cj_order_id=${target.cjOrderId} has no tracking number yet (cj_order_status=${detail.orderStatus ?? "unknown"})`
      )
      continue
    }

    // Logistics detail, best-effort: a trackInfo failure never blocks
    // writing the tracking number itself.
    let trackInfoSeen = false
    try {
      const track = await throttled(() => client.trackShipment(trackingNumber))
      trackInfoSeen = track != null
    } catch (e) {
      logger.warn(
        `CJ tracking sync: trackInfo lookup failed for tracking_number=${trackingNumber}: ${(e as Error).message}`
      )
    }

    logger.info(
      `CJ tracking sync${dryRun ? " DRY RUN" : ""}: fulfillment=${target.fulfillmentId} cj_order_id=${target.cjOrderId} tracking_number=${trackingNumber} logistic_name=${detail.logisticName ?? "unknown"} cj_order_status=${detail.orderStatus ?? "unknown"} track_info=${trackInfoSeen ? "available" : "unavailable"}`
    )

    if (dryRun) {
      logger.info(
        `CJ tracking sync DRY RUN: would write tracking_number=${trackingNumber} onto fulfillment=${target.fulfillmentId} — nothing changed`
      )
      continue
    }
    if (target.alreadyShipped) {
      result.skipped++
      logger.warn(
        `CJ tracking sync: fulfillment=${target.fulfillmentId} is already marked shipped — not creating a second shipment; record tracking_number=${trackingNumber} manually`
      )
      continue
    }

    // Guarded per fulfillment: one failure never aborts the run.
    try {
      // The same workflow the admin "create shipment" route runs. It
      // writes the label (tracking number) and emits shipment.created,
      // which the existing shipment-created subscriber turns into the
      // customer shipping email — only now that a real tracking number
      // exists.
      await createShipmentWorkflow(container).run({
        input: {
          id: target.fulfillmentId,
          labels: [
            {
              tracking_number: trackingNumber,
              tracking_url: "",
              label_url: "",
            },
          ],
        },
      })
      try {
        await fulfillmentModule.updateFulfillment(target.fulfillmentId, {
          data: {
            ...target.existingData,
            cj_tracking_number: trackingNumber,
            cj_logistic_name: detail.logisticName ?? null,
            cj_order_status: detail.orderStatus ?? null,
            cj_tracking_synced_at: new Date().toISOString(),
          },
        })
      } catch (e) {
        // The shipment (and its label) is already written; a failed
        // data stamp must not read as a failed sync.
        logger.warn(
          `CJ tracking sync: shipment created for fulfillment=${target.fulfillmentId} but data stamp failed: ${(e as Error).message}`
        )
      }
      result.updated++
      logger.info(
        `CJ tracking sync: wrote tracking_number=${trackingNumber} onto fulfillment=${target.fulfillmentId}`
      )
    } catch (e) {
      result.failed++
      logger.error(
        `CJ tracking sync: failed for fulfillment=${target.fulfillmentId} (cj_order_id=${target.cjOrderId}): ${(e as Error).message}`
      )
    }
  }

  logger.info(
    `CJ tracking sync: done — checked=${result.checked} pending=${result.pending} updated=${result.updated} no_fulfillment=${result.noFulfillment} skipped=${result.skipped} failed=${result.failed} dry_run=${result.dryRun}`
  )
  return result
}
