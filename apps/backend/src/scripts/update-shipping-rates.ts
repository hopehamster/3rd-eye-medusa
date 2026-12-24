/**
 * Replace the $0.10 placeholder shipping price with a margin-checked rate —
 * ops tool, NOT run automatically (NotebookLM plan item 2, 2026-12-24).
 *
 *   CONFIRM_SHIPPING_RATE_UPDATE=true \
 *     npx medusa exec ./src/scripts/update-shipping-rates.ts
 *
 * Without the CONFIRM env var the script is read-only: it lists the current
 * shipping options and their prices and changes nothing.
 *
 * Rate math (from real CJ freight figures, Research & Sourcing snapshots
 * 2026-12-19 to 2026-12-23, CN -> US, quantity 1, cheapest of 30 options):
 *   citrine bracelet $2.06, amethyst heart $2.06, amethyst chain $2.06,
 *   chakra pendant $2.06, triple-protection generic $2.27, rose quartz $4.88.
 *   Tracked range: $2.06-$4.88. A flat US rate of $5.95 covers the highest
 *   tracked freight with a $1.07 (22%) buffer for freight variance.
 *   Store prices run at 2.5x CJ cost with ~60% goods margin before freight
 *   on sampled products, so the rate does not eat the margin when a customer
 *   pays it, and the store can absorb it on a promotion without going under
 *   water on tracked products.
 *
 * NOT covered by the data, deliberately left alone and flagged:
 *   - EU / rest-of-world freight: no verified CJ freight figures in our
 *     records, so no rate is invented for those zones.
 *   - Express: no CJ express freight figures in our records.
 *   - Heavy pieces (singing bowls, large pyramids): outside the tracked set;
 *     their freight must be checked before this flat rate is trusted for them.
 *
 * Amount scale: the live placeholder reads $0.10 for a stored amount of 10,
 * i.e. this catalogue stores money in minor units (cents). The script
 * verifies that scale against the current value before writing: it only
 * proceeds when the current USD amount is 10 (the known placeholder).
 */
import { updateShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { ExecArgs } from "@medusajs/framework/types"

const PLACEHOLDER_USD_MINOR = 10 // $0.10 — the placeholder being replaced
const NEW_STANDARD_USD_MINOR = 595 // $5.95 — math in the header comment

type ShippingOptionRow = {
  id: string
  name: string
  price_type: string
  prices?: { id: string; amount: number; currency_code: string }[]
}

export default async function updateShippingRates({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const confirmed = process.env.CONFIRM_SHIPPING_RATE_UPDATE === "true"

  const { data } = (await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "price_type", "prices.*"],
  })) as unknown as { data: ShippingOptionRow[] }

  const options = data ?? []
  if (!options.length) {
    logger.error("update-shipping-rates: no shipping options found — nothing to do")
    return
  }

  for (const option of options) {
    const prices = (option.prices ?? [])
      .map((p) => `${p.currency_code}=${p.amount}`)
      .join(", ")
    logger.info(
      `update-shipping-rates: option ${option.id} "${option.name}" (${option.price_type}) prices: ${prices || "none"}`
    )
  }

  const standard = options.filter((o) => /standard/i.test(o.name))
  if (standard.length !== 1) {
    logger.error(
      `update-shipping-rates: expected exactly 1 option named like "Standard", found ${standard.length} — refusing to guess`
    )
    return
  }

  const target = standard[0]
  const usd = (target.prices ?? []).find((p) => p.currency_code === "usd")
  if (!usd) {
    logger.error("update-shipping-rates: Standard option has no USD price — refusing")
    return
  }
  if (usd.amount !== PLACEHOLDER_USD_MINOR) {
    logger.error(
      `update-shipping-rates: Standard USD amount is ${usd.amount}, not the known placeholder ${PLACEHOLDER_USD_MINOR} — the scale or the rate has changed since this script was written; refusing`
    )
    return
  }

  if (!confirmed) {
    logger.info(
      "update-shipping-rates: read-only run. Would set Standard Shipping USD " +
        `${PLACEHOLDER_USD_MINOR} -> ${NEW_STANDARD_USD_MINOR} (minor units). ` +
        "Re-run with CONFIRM_SHIPPING_RATE_UPDATE=true to apply."
    )
    return
  }

  await updateShippingOptionsWorkflow(container).run({
    input: [
      {
        id: target.id,
        prices: [{ currency_code: "usd", amount: NEW_STANDARD_USD_MINOR }],
      },
    ],
  })
  logger.info(
    `update-shipping-rates: Standard Shipping USD set to ${NEW_STANDARD_USD_MINOR} (minor units) on option ${target.id}`
  )
}
