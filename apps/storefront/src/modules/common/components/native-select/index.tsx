import { ChevronUpDown } from "@medusajs/icons"
import { clx } from "@modules/common/components/ui"
import {
  SelectHTMLAttributes,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react"

export type NativeSelectProps = {
  placeholder?: string
  errors?: Record<string, unknown>
  touched?: Record<string, unknown>
  /** Field-level error message, rendered under this field (issue #351). */
  error?: string
} & SelectHTMLAttributes<HTMLSelectElement>

const NativeSelect = forwardRef<HTMLSelectElement, NativeSelectProps>(
  (
    {
      placeholder = "Select...",
      defaultValue,
      className,
      children,
      errors,
      error,
      name,
      ...props
    },
    ref
  ) => {
    const recordError = name ? errors?.[name] : undefined
    const errorMessage =
      error ?? (typeof recordError === "string" ? recordError : undefined)
    const errorId = name
      ? `${name.replace(/[^a-zA-Z0-9_-]/g, "-")}-error`
      : undefined
    const innerRef = useRef<HTMLSelectElement>(null)
    const [isPlaceholder, setIsPlaceholder] = useState(false)

    useImperativeHandle<HTMLSelectElement | null, HTMLSelectElement | null>(
      ref,
      () => innerRef.current
    )

    useEffect(() => {
      if (innerRef.current && innerRef.current.value === "") {
        setIsPlaceholder(true)
      } else {
        setIsPlaceholder(false)
      }
    }, [innerRef.current?.value])

    return (
      <div>
        <div
          onFocus={() => innerRef.current?.focus()}
          onBlur={() => innerRef.current?.blur()}
          className={clx(
            "relative flex items-center text-base-regular border bg-paper-raised text-paper-text rounded-specimen hover:bg-paper-surface transition-colors",
            errorMessage ? "border-rose-500" : "border-paper-border",
            className,
            {
              "text-paper-muted": isPlaceholder,
            }
          )}
        >
          <select
            ref={innerRef}
            name={name}
            aria-invalid={errorMessage ? true : undefined}
            aria-describedby={errorMessage ? errorId : undefined}
            defaultValue={defaultValue}
            {...props}
            className="appearance-none flex-1 bg-transparent border-none px-4 py-2.5 transition-colors duration-150 outline-none "
          >
            <option disabled value="">
              {placeholder}
            </option>
            {children}
          </select>
          <span className="absolute right-4 inset-y-0 flex items-center pointer-events-none ">
            <ChevronUpDown />
          </span>
        </div>
        {errorMessage && (
          <p
            id={errorId}
            className="mt-1 text-sm text-rose-600"
            data-testid={name ? `${name}-error` : undefined}
          >
            {errorMessage}
          </p>
        )}
      </div>
    )
  }
)

NativeSelect.displayName = "NativeSelect"

export default NativeSelect
