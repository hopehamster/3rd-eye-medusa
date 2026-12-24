export interface CJModuleOptions {
  apiKey?: string
  email?: string
  /** Override the CJ API base URL (sandbox/testing). */
  baseUrl?: string
  /** Dry-run: log the order payload instead of calling CJ. Default true. */
  dryRun?: boolean
}

export interface CJOrderLine {
  vid: string
  quantity: number
}

export interface CJOrderPayload {
  externalOrderNumber: string
  /** CJ requires both spellings; omit either and it reports that one as empty. */
  shippingCustomerName: string
  customerName: string
  emailAddress?: string
  /** Country the goods ship FROM — CJ requires it and rejects the order without it. */
  fromCountryCode: string
  /** CJ requires BOTH of these; omit either and it reports that one as empty. */
  shippingCountry: string
  shippingCountryCode: string
  shippingProvince?: string
  shippingCity?: string
  shippingAddress: string
  shippingAddress2?: string
  shippingZip?: string
  shippingPhone?: string
  products: CJOrderLine[]
  logisticName?: string
  remark?: string
}

export interface CJOrderResult {
  orderId: string
  orderNumber?: string
}

export interface CJProductSummary {
  id: string
  nameEn?: string
  sku?: string
  bigImage?: string
  sellPrice?: string
  listedNum?: number
  warehouseInventoryNum?: number
}

export interface CJVariant {
  vid?: string
  variantSku?: string
  variantNameEn?: string
  variantSellPrice?: string
  variantKey?: string
}

export interface CJProductDetail {
  id: string
  nameEn?: string
  description?: string
  bigImage?: string
  images?: string[]
  variants?: CJVariant[]
}

export interface CJInventoryEntry {
  countryCode?: string
  totalInventoryNum?: number
  cjInventoryNum?: number
}

/** Order detail as returned by CJ's getOrderDetail (tracking sync source). */
export interface CJOrderDetail {
  trackingNumber?: string
  logisticName?: string
  orderStatus?: string
}

/**
 * CJ error code 1602002: the product has been removed from CJ's shelves.
 * The stock/price sync treats this as a removal *signal* and logs it only —
 * unpublishing is Store Ops' guarded route, never this module's job.
 */
export const CJ_REMOVED_FROM_SHELVES_CODE = "1602002"

export interface CJStockPriceSyncResult {
  dryRun: boolean
  /** Variants with a cj_vid that were compared. */
  checked: number
  priceDrift: number
  stockDrift: number
  /** Products CJ reported with code 1602002 (removed from shelves). */
  removals: number
  /** Variants actually written (always 0 while dry-run is on). */
  applied: number
  skipped: number
  failed: number
}

export interface CJTrackingSyncResult {
  dryRun: boolean
  /** Fulfillments carrying a CJ order id that were polled. */
  checked: number
  /** CJ has no tracking number for these yet. */
  pending: number
  /** Fulfillments actually written (always 0 while dry-run is on). */
  updated: number
  /** CJ orders known from order metadata with no Medusa fulfillment to write to. */
  noFulfillment: number
  skipped: number
  failed: number
}