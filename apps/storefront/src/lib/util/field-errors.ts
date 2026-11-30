/**
 * Field-level form errors (issues #351, #352).
 *
 * Per the Modern Web Guidance forms guide: validate on submit, show each
 * error next to the field that caused it (aria-invalid + aria-describedby),
 * and move focus to the first invalid field. Errors no field caused stay
 * form-level and are shown in the top-of-page PageAlert instead.
 */

export type FieldErrors = Record<string, string>

export const REQUIRED_MESSAGE = "This field is required."
export const EMAIL_MESSAGE = "Enter a valid email address."

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Validate the named, required/email controls of a form in DOM order. */
export function validateFormFields(form: HTMLFormElement): FieldErrors {
  const errors: FieldErrors = {}
  const controls = form.querySelectorAll<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >("input[name], select[name], textarea[name]")

  controls.forEach((control) => {
    if (control.disabled || !control.name || control.type === "hidden") {
      return
    }
    const value = control.value?.trim() ?? ""
    if (control.required && !value) {
      errors[control.name] = REQUIRED_MESSAGE
    } else if (
      control instanceof HTMLInputElement &&
      control.type === "email" &&
      value &&
      !EMAIL_PATTERN.test(value)
    ) {
      errors[control.name] = EMAIL_MESSAGE
    }
  })

  return errors
}

/** Scroll to and focus the first field (in DOM order) that has an error. */
export function focusFirstFieldError(
  form: HTMLFormElement | null,
  errors: FieldErrors
) {
  if (!form) {
    return
  }
  const controls = form.querySelectorAll<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >("input[name], select[name], textarea[name]")

  for (const control of Array.from(controls)) {
    if (control.name && errors[control.name]) {
      control.scrollIntoView({ behavior: "smooth", block: "center" })
      control.focus({ preventScroll: true })
      return
    }
  }
}

/**
 * Run submit-time validation for a form. When a field fails, the submit is
 * stopped, the errors are handed to the caller for rendering at the field,
 * and focus moves to the first failed field. Returns true when invalid.
 */
export function blockInvalidSubmit(
  event: React.FormEvent<HTMLFormElement>,
  setErrors: (errors: FieldErrors) => void
): boolean {
  const errors = validateFormFields(event.currentTarget)
  if (Object.keys(errors).length === 0) {
    setErrors({})
    return false
  }
  event.preventDefault()
  setErrors(errors)
  const form = event.currentTarget
  requestAnimationFrame(() => focusFirstFieldError(form, errors))
  return true
}

const FIELD_KEYWORDS: [string, string[]][] = [
  ["email", ["email", "e-mail"]],
  ["password", ["password"]],
  ["first_name", ["first name", "first_name"]],
  ["last_name", ["last name", "last_name"]],
  ["postal_code", ["postal", "zip"]],
  ["country_code", ["country"]],
  ["address_1", ["address"]],
  ["city", ["city"]],
  ["phone", ["phone"]],
]

/**
 * Map a server-returned message onto the field it names, when it names one.
 * `fieldNames` are the form's full field names (e.g.
 * "shipping_address.first_name" or "email"); the first field whose short
 * name matches a keyword in the message wins. Returns null when no field
 * can be named — that error is form-level and belongs in the PageAlert.
 */
export function fieldErrorFromMessage(
  message: string,
  fieldNames: string[]
): { field: string; message: string } | null {
  const text = message.toLowerCase()
  for (const [shortName, keywords] of FIELD_KEYWORDS) {
    if (!keywords.some((keyword) => text.includes(keyword))) {
      continue
    }
    const field = fieldNames.find(
      (name) => name === shortName || name.endsWith(`.${shortName}`)
    )
    if (field) {
      return { field, message }
    }
  }
  return null
}
