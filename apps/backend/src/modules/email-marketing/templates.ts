/**
 * Lifecycle email templates.
 *
 * COPY RULES (claims gate): plain welcome / thank-you / cart-reminder copy
 * only. No effect or efficacy claims about any product, no fake urgency
 * (no countdowns, no "only X left", no invented deadlines), and no
 * discounts or offers — none exist for these flows. Product names and
 * prices are the customer's own cart/listing data, interpolated escaped.
 *
 * The Resend notification provider (../resend-notification) takes the
 * final subject/html/text rendered here — same contract as the
 * order-placed subscriber's confirmation email.
 */

/** Same escaping rule as subscribers/order-placed.ts. */
export const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

export type RenderedEmail = {
  subject: string
  html: string
  text: string
}

export type CartLine = {
  title: string
  quantity: number
}

const shell = (heading: string, bodyHtml: string): string => `
<!DOCTYPE html>
<html>
<body style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #2a2a2a; background: #faf8f5;">
  <div style="text-align: center; margin-bottom: 32px;">
    <h1 style="font-size: 28px; margin: 0; letter-spacing: 2px;">3RD EYE SUPPLY</h1>
    <p style="color: #888; font-size: 13px; margin-top: 4px;">crystals &amp; sacred tools</p>
  </div>
  <h2 style="font-size: 20px;">${escapeHtml(heading)}</h2>
  ${bodyHtml}
  <p style="margin-top: 32px; color: #888; font-size: 13px; text-align: center;">
    — The 3rd Eye Supply team
  </p>
</body>
</html>`

const cartListHtml = (items: CartLine[]): string =>
  items.length
    ? `<ul>${items
        .map(
          (item) =>
            `<li>${escapeHtml(item.title)} × ${Math.max(1, item.quantity || 1)}</li>`
        )
        .join("")}</ul>`
    : ""

const cartListText = (items: CartLine[]): string =>
  items.map((item) => `- ${item.title} x ${Math.max(1, item.quantity || 1)}`).join("\n")

/** Welcome — sent once, right after a capture form subscribes an address. */
export function welcomeEmail(): RenderedEmail {
  return {
    subject: "Welcome to 3rd Eye Supply",
    html: shell(
      "Welcome — glad you're here",
      `<p>Thanks for joining the 3rd Eye Supply list.</p>
       <p>Every so often we'll write with new pieces in the shop, the guides
       in our Canon, and notes from the Oracles. No noise in between.</p>
       <p>If this wasn't you, just ignore this email — nothing else will
       be sent to confirm it.</p>`
    ),
    text: [
      "Welcome — glad you're here.",
      "",
      "Thanks for joining the 3rd Eye Supply list. Every so often we'll write with new pieces in the shop, the guides in our Canon, and notes from the Oracles. No noise in between.",
      "",
      "If this wasn't you, just ignore this email.",
      "",
      "— The 3rd Eye Supply team",
    ].join("\n"),
  }
}

/** Abandoned cart — a plain reminder of what the customer left in a cart. */
export function abandonedCartEmail(opts: {
  items: CartLine[]
  cartUrl?: string
}): RenderedEmail {
  const link = opts.cartUrl
    ? `<p><a href="${escapeHtml(opts.cartUrl)}">Return to your cart</a></p>`
    : ""
  return {
    subject: "Your cart at 3rd Eye Supply",
    html: shell(
      "You left a few things in your cart",
      `<p>No rush — your cart is saved as you left it:</p>
       ${cartListHtml(opts.items)}
       ${link}
       <p>If you checked out already, or changed your mind, you can ignore this note.</p>`
    ),
    text: [
      "You left a few things in your cart at 3rd Eye Supply. No rush — your cart is saved as you left it:",
      "",
      cartListText(opts.items),
      ...(opts.cartUrl ? ["", `Return to your cart: ${opts.cartUrl}`] : []),
      "",
      "If you checked out already, or changed your mind, you can ignore this note.",
      "",
      "— The 3rd Eye Supply team",
    ].join("\n"),
  }
}

/**
 * Browse abandonment — STUB template.
 * Plain "you looked at this" copy only; the flow itself is not wired to
 * any event yet (see flows.ts).
 */
export function browseAbandonmentEmail(opts: {
  productTitle: string
  productUrl?: string
}): RenderedEmail {
  const link = opts.productUrl
    ? `<p><a href="${escapeHtml(opts.productUrl)}">See it again</a></p>`
    : ""
  return {
    subject: "Still thinking it over?",
    html: shell(
      "Still thinking it over?",
      `<p>You recently looked at <strong>${escapeHtml(opts.productTitle)}</strong> in the shop. It's still listed there if you'd like another look.</p>
       ${link}`
    ),
    text: [
      `You recently looked at ${opts.productTitle} in the shop. It's still listed there if you'd like another look.`,
      ...(opts.productUrl ? ["", opts.productUrl] : []),
      "",
      "— The 3rd Eye Supply team",
    ].join("\n"),
  }
}

/** Post-purchase — STUB template. A thank-you; the order confirmation
 *  email itself already exists (subscribers/order-placed.ts). */
export function postPurchaseEmail(opts: { productTitle?: string }): RenderedEmail {
  const piece = opts.productTitle
    ? `<p>We hope <strong>${escapeHtml(opts.productTitle)}</strong> has found its place with you.</p>`
    : `<p>We hope your pieces have found their place with you.</p>`
  return {
    subject: "Thank you for your order",
    html: shell(
      "Thank you",
      `${piece}
       <p>If anything about your order needs attention, just reply to this email — a real person reads these.</p>`
    ),
    text: [
      "Thank you for your order from 3rd Eye Supply.",
      "",
      "If anything about your order needs attention, just reply to this email — a real person reads these.",
      "",
      "— The 3rd Eye Supply team",
    ].join("\n"),
  }
}

/** Win-back — STUB template. A plain hello, no offer, no pressure. */
export function winBackEmail(): RenderedEmail {
  return {
    subject: "It's been a while — hello from 3rd Eye Supply",
    html: shell(
      "It's been a while",
      `<p>Hello — it's been some time since you last visited 3rd Eye Supply. The shop and the Canon guides are still here whenever you'd like to look around.</p>
       <p>If you'd rather not hear from us, the unsubscribe link below will take you off the list.</p>`
    ),
    text: [
      "Hello — it's been some time since you last visited 3rd Eye Supply. The shop and the Canon guides are still here whenever you'd like to look around.",
      "",
      "If you'd rather not hear from us, use the unsubscribe link in this email to leave the list.",
      "",
      "— The 3rd Eye Supply team",
    ].join("\n"),
  }
}
