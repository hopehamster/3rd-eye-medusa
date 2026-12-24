/**
 * email-flow workflow: render + send one lifecycle email.
 *
 *   gate (EMAIL_FLOWS_ENABLED, default OFF) -> stub check -> render the
 *   flow's template -> send through the Notification module (the Resend
 *   provider takes the final subject/html/text) -> record the send on
 *   the subscriber, when the recipient is one.
 *
 * Implemented end-to-end: welcome, abandoned-cart.
 * Stubs (template exists, workflow returns status "stub" and sends
 * nothing): browse-abandonment, post-purchase, win-back — see
 * modules/email-marketing/flows.ts for the trigger TODOs.
 */
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { Modules } from "@medusajs/framework/utils"
import { EMAIL_MARKETING_MODULE } from "../modules/email-marketing"
import type EmailMarketingModuleService from "../modules/email-marketing/service"
import {
  getEmailFlow,
  isEmailFlowsEnabled,
  type EmailFlowContext,
  type EmailFlowKey,
} from "../modules/email-marketing/flows"

export interface EmailFlowInput {
  flow: EmailFlowKey
  to: string
  context?: EmailFlowContext
}

export type EmailFlowResult = {
  status: "sent" | "disabled" | "stub" | "skipped" | "unknown-flow"
  flow: string
  to: string
}

const sendEmailFlowStep = createStep(
  "send-email-flow",
  async (
    input: EmailFlowInput,
    { container }
  ): Promise<StepResponse<EmailFlowResult>> => {
    if (!isEmailFlowsEnabled()) {
      return new StepResponse({ status: "disabled" as const, flow: input.flow, to: input.to })
    }

    const flow = getEmailFlow(input.flow)
    if (!flow) {
      return new StepResponse({ status: "unknown-flow" as const, flow: input.flow, to: input.to })
    }
    if (flow.status === "stub") {
      // TODO(flow-triggers): remove the stub status in flows.ts once the
      // flow's trigger exists; the template already renders.
      return new StepResponse({ status: "stub" as const, flow: input.flow, to: input.to })
    }

    const marketing = container.resolve(
      EMAIL_MARKETING_MODULE
    ) as unknown as EmailMarketingModuleService

    // Only email people who actually subscribed (welcome) or who are
    // known subscribers (abandoned-cart). A one-off address with no
    // subscriber record is skipped, never mailed cold.
    const subscriber = await marketing.findByEmail(input.to)
    if (!subscriber || subscriber.status !== "subscribed") {
      return new StepResponse({ status: "skipped" as const, flow: input.flow, to: input.to })
    }
    if (await marketing.hasFlowBeenSent(subscriber.id, flow.key)) {
      return new StepResponse({ status: "skipped" as const, flow: input.flow, to: input.to })
    }

    const rendered = flow.render(input.context ?? {})

    const notificationModule = container.resolve(Modules.NOTIFICATION)
    await notificationModule.createNotifications({
      to: subscriber.email,
      channel: "email",
      template: `email-flow-${flow.key}`,
      data: {
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      },
    })

    await marketing.recordFlowSent(subscriber.id, flow.key)
    return new StepResponse({ status: "sent", flow: flow.key, to: subscriber.email })
  }
)

export const sendEmailFlowWorkflow = createWorkflow(
  "send-email-flow",
  (input: EmailFlowInput) => {
    const result = sendEmailFlowStep(input)
    return new WorkflowResponse(result)
  }
)
