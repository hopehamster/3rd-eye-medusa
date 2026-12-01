import { login } from "@lib/data/customer"
import { LOGIN_VIEW } from "@modules/account/templates/login-template"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import { PageAlert } from "@modules/common/components/ui"
import {
  FieldErrors,
  blockInvalidSubmit,
  fieldErrorFromMessage,
  focusFirstFieldError,
} from "@lib/util/field-errors"
import { useActionState, useEffect, useRef, useState } from "react"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const LOGIN_FIELD_NAMES = ["email", "password"]

const Login = ({ setCurrentView }: Props) => {
  const [message, formAction] = useActionState(login, null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [pageError, setPageError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  // A service failure that names a field goes to that field; the rest are
  // page-level and go to the alert at the top of the form (#351, #352).
  useEffect(() => {
    if (message?.state !== "error") {
      return
    }
    const mapped = fieldErrorFromMessage(message.error, LOGIN_FIELD_NAMES)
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
      className="max-w-sm w-full flex flex-col items-center"
      data-testid="login-page"
    >
      <h1 className="text-large-semi uppercase mb-6">Welcome back</h1>
      <p className="text-center text-base-regular text-ui-fg-base mb-8">
        Sign in to access an enhanced shopping experience.
      </p>
      {message?.state === "verification_required" && (
        <div
          className="w-full mb-6 text-center text-base-regular text-ui-fg-base bg-ui-bg-subtle border border-ui-border-base rounded-rounded p-4"
          data-testid="login-verification-message"
        >
          We sent a verification link to <strong>{message.email}</strong>.
          Please verify your email, then sign in.
        </div>
      )}
      <form
        className="w-full"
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
        <PageAlert message={pageError} data-testid="login-error-message" />
        <div className="flex flex-col w-full gap-y-2">
          <Input
            label="Email"
            name="email"
            type="email"
            title="Enter a valid email address."
            autoComplete="email"
            required
            error={fieldErrors["email"]}
            data-testid="email-input"
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            error={fieldErrors["password"]}
            data-testid="password-input"
          />
        </div>
        <SubmitButton data-testid="sign-in-button" className="w-full mt-6">
          Sign in
        </SubmitButton>
      </form>
      <span className="text-center text-ui-fg-base text-small-regular mt-6">
        Not a member?{" "}
        <button
          onClick={() => setCurrentView(LOGIN_VIEW.REGISTER)}
          className="underline"
          data-testid="register-button"
        >
          Join us
        </button>
        .
      </span>
    </div>
  )
}

export default Login
