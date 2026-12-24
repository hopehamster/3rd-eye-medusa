# CJ fulfillment provider

Auto-places dropship orders with the supplier when a fulfillment is created
in Medusa. Shoppers only ever see generic option names ("Standard Shipping",
"Express Shipping") — the supplier is never named.

## Setup

1. Env vars (see `apps/backend/.env.template`):
   - `CJ_API_KEY`, `CJ_EMAIL` — from the CJ account API page
   - `CJ_DRY_RUN=true` (default) — logs the order payload instead of calling CJ.
     Set to `false` only after verifying a real order end-to-end.
2. Tag every variant's metadata with its CJ variant id:
   `metadata: { cj_vid: "<CJ variant id>" }`
   The catalog sync sets this; untagged variants fail fulfillment loudly.
3. In admin: create a shipping option using this provider's options
   (`cj-standard` / `cj-express`), flat-rate pricing.

## How it works

- `createFulfillment` resolves `cj_vid` per line item via remote query
  (fulfillment item → order line item → product variant metadata),
  builds the CJ order from the shipping address, and calls
  `POST /shopping/order/createOrder`. The CJ order id is stored on the
  fulfillment's `data`.
- `getFulfillmentDocuments` pulls the tracking number from CJ for the admin UI.
- `cancelFulfillment` cannot cancel via CJ's API — it logs a warning so ops
  cancels in the CJ dashboard instead of assuming success.

## Phase 4 — stock/price sync and tracking sync

Built in `sync.ts`, run by two scheduled jobs in `src/jobs/` (Medusa
auto-loads every file there with a `config` export — no registration in
`medusa-config.ts` is needed, same as `cj-product-discovery`):

- `cj-stock-price-sync` — every 6 hours (`0 */6 * * *`)
- `cj-tracking-sync` — every 30 minutes (`*/30 * * * *`)

### Dry-run gates everything

Both syncs read the same switch as the provider: **dry-run is ON unless
`CJ_DRY_RUN` is explicitly `"false"`**. With dry-run on, the syncs only
read CJ and Medusa and log what they *would* change — every comparison
line carries both the CJ value and the Medusa value. Nothing is written.
With dry-run off, each write is guarded per variant / per fulfillment:
one failing row is logged and counted, and the run continues.

### Stock/price sync (`runCJStockPriceSync`)

- Scope: every product variant whose metadata carries `cj_vid`. The CJ
  product id comes from the product's `metadata.cj_pid` (falling back to
  the variant's); a variant with a `cj_vid` but no `cj_pid` is logged and
  skipped — the CJ client fetches price/stock by product id, so there is
  nothing honest to compare without one.
- Per CJ product (fetched once, throttled to CJ's ~1 request/second with
  rate-limit retry, mirroring the CJ scripts): variant sell prices from
  `getProduct`, stock from `getInventory`.
- Price comparison: the expected retail price is the catalogue's own
  rule from `cj-import-products` — CJ sell price × 2.5, EUR at 0.92 of
  USD. A Medusa price matches when it equals the expected value in
  either representation in use in this catalogue (major units from the
  discovery workflow, or the import script's `money()` figure); the raw
  Medusa amount is logged either way. On drift with dry-run off, the
  existing USD/EUR prices are updated in place through the pricing
  module's `upsertPriceSets` (price set resolved via the product module,
  the discovery workflow's pattern).
- Stock comparison: CJ stock is **product-level** — the sum of
  `totalInventoryNum` across warehouses from `getInventoryByPid`; the CJ
  client exposes no per-variant stock, so every variant of a product is
  compared against that total. Medusa stock is the sum of
  `stocked_quantity` across the variant's inventory levels. Variants with
  no inventory items (the CJ catalogue mostly runs
  `manage_inventory=false`) are logged as `medusa_stock=untracked` and
  never written. With dry-run off, stock is only written when a variant
  has exactly one inventory item with exactly one level — writing a
  product total onto several levels would multiply it.
- **Removal signal:** if CJ answers a product lookup with code
  `1602002` ("removed from shelves"), the sync logs it as
  `REMOVAL SIGNAL ... cj_code=1602002` and counts it. It does **not**
  unpublish anything — unpublishing stays with Store Ops' guarded route.

### Tracking sync (`runCJTrackingSync`)

- Scope: CJ orders known to the module, from both records the module
  leaves behind — fulfillments whose `data.cj_order_id` is set (the
  provider path), and orders whose metadata carries a CJ order id (the
  `cj-fulfill-order` script path; tracking is written onto the order's
  Medusa fulfillment). A CJ order with no Medusa fulfillment at all is
  logged as such; there is nothing to write to. Fulfillments that
  already have a tracking label, or are already marked shipped, are
  skipped.
- Per order: `getOrderDetail` for the tracking number, carrier
  (`logisticName`) and CJ order status, plus a best-effort
  `trackShipment` logistics lookup (its failure never blocks writing the
  tracking number). No tracking number yet = logged as pending.
- With dry-run off, the tracking number is written by running
  `createShipmentWorkflow` — the same workflow the admin "create
  shipment" route runs — with the tracking number as the fulfillment
  label. That emits `shipment.created`, so the existing
  `shipment-created` subscriber sends the customer shipping email, which
  it only does when a real tracking number exists. The fulfillment's
  `data` is also stamped with `cj_tracking_number`, `cj_logistic_name`,
  `cj_order_status` and `cj_tracking_synced_at`.

### Still outside this module

- CJ catalog sync: import products, set `cj_vid` metadata + intent tags.
  Lives outside this module (the discovery workflow and the
  `cj-import-products` / `map-cj-vids` scripts).
