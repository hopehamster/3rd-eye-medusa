"use client"

import { useActionState, useEffect, useRef, useState } from "react"
import Input from "@modules/common/components/input"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import { PageAlert } from "@modules/common/components/ui"
import {
  FieldErrors,
  blockInvalidSubmit,
  fieldErrorFromMessage,
  focusFirstFieldError,
} from "@lib/util/field-errors"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { signup } from "@lib/data/customer"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const REGISTER_FIELD_NAMES = ["first_name", "last_name", "email", "phone", "password"]

const Register = ({ setCurrentView }: Props) => {
  const [message, formAction] = useActionState(signup, null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pageError, setPageError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  // A service failure that names a field goes to that field; the rest are
  // page-level and go to the alert at the top of the form (#351, #352).
  useEffect(() => {
    if (message?.state !== "error") {
      return
    }
    const mapped = fieldErrorFromMessage(message.error, REGISTER_FIELD_NAMES)
    if (mapped) {
      const next = { [mapped.field]: mapped.message }
      setFieldErrors(next)
      setPageError(null)
      requestAnimationFrame(() => focusFirstFieldError(formRef.current, next))
    } else {
      setFieldErrors({})
      setPageError(message.error)
    }
  }, [message])

  const clearFieldError = (name?: string) => {
    if (!name) {
      return
    }
    setFieldErrors((prev) => {
      if (!prev[name]) {
        return prev
      }
      const next = { ...prev }
      delete next[name]
      return next
    })
  }

  return (
    <div
      className="max-w-sm flex flex-col items-center"
      data-testid="register-page"
    >
      <h1 className="text-large-semi uppercase mb-6">
        Become a 3rd Eye Supply Member
      </h1>
      <p className="text-center text-base-regular text-ui-fg-base mb-4">
        Create your 3rd Eye Supply Member profile, and get access to an enhanced
        shopping experience.
      </p>
      {message?.state === "verification_required" && (
        <div
          className="w-full mb-4 text-center text-base-regular text-ui-fg-base bg-ui-bg-subtle border border-ui-border-base rounded-rounded p-4"
          data-testid="register-verification-message"
        >
          We sent a verification link to <strong>{message.email}</strong>.
          Please check your inbox to verify your email, then sign in.
        </div>
      )}
      <form
        className="w-full flex flex-col"
        noValidate
        ref={formRef}
        action={formAction}
        onSubmit={(event) => {
          setPageError(null)
          blockInvalidSubmit(event, setFieldErrors)
        }}
        onChange={(event) =>
          clearFieldError((event.target as HTMLInputElement).name)
        }
      >
        <PageAlert message={pageError} data-testid="register-error" />
        <div className="flex flex-col w-full gap-y-2">
          <Input
            label="First name"
            name="first_name"
            error={fieldErrors["first_name"]}
            required
            autoComplete="given-name"
            data-testid="first-name-input"
          />
          <Input
            label="Last name"
            name="last_name"
            error={fieldErrors["last_name"]}
            required
            autoComplete="family-name"
            data-testid="last-name-input"
          />
          <Input
            label="Email"
            name="email"
            error={fieldErrors["email"]}
            required
            type="email"
            autoComplete="email"
            data-testid="email-input"
          />
          <Input
            label="Phone"
            name="phone"
            error={fieldErrors["phone"]}
            type="tel"
            autoComplete="tel"
            data-testid="phone-input"
          />
          <Input
            label="Password"
            name="password"
            error={fieldErrors["password"]}
            required
            type="password"
            autoComplete="new-password"
            data-testid="password-input"
          />
        </div>
        <span className="text-center text-ui-fg-base text-small-regular mt-6">
          By creating an account, you agree to 3rd Eye Supply&apos;s{" "}
          <LocalizedClientLink
            href="/content/privacy-policy"
            className="underline"
          >
            Privacy Policy
          </LocalizedClientLink>{" "}
          and{" "}
          <LocalizedClientLink
            href="/content/terms-of-use"
            className="underline"
          >
            Terms of Use
          </LocalizedClientLink>
          .
        </span>
        <SubmitButton className="w-full mt-6" data-testid="register-button">
          Join
        </SubmitButton>
      </form>
      <span className="text-center text-ui-fg-base text-small-regular mt-6">
        Already a member?{" "}
        <button
          onClick={() => setCurrentView(LOGIN_VIEW.SIGN_IN)}
          className="underline"
        >
          Sign in
        </button>
        .
      </span>
    </div>
  )
}

export default Register
