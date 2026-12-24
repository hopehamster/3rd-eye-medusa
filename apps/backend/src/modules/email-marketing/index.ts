/**
 * Email marketing module: capture subscribers + lifecycle flow scaffolding.
 *
 * NOT registered yet — medusa-config.ts must add:
 *   { resolve: "./src/modules/email-marketing" }
 * to its `modules` array before the subscribe route or the flow workflow
 * can resolve this service. (Flagged in the build report; medusa-config.ts
 * was out of scope for that change.)
 *
 * Sending goes through the existing Notification module (the Resend
 * provider in ../resend-notification renders/sends the final subject/html
 * this module's templates produce) and is gated by EMAIL_FLOWS_ENABLED —
 * see flows.ts.
 */
import { Module } from "@medusajs/framework/utils"
import EmailMarketingModuleService from "./service"

export const EMAIL_MARKETING_MODULE = "email_marketing"

export default Module(EMAIL_MARKETING_MODULE, {
  service: EmailMarketingModuleService,
})
