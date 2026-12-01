import { Label } from "@modules/common/components/ui"
import React, { useEffect, useImperativeHandle, useState } from "react"

import Eye from "@modules/common/icons/eye"
import EyeOff from "@modules/common/icons/eye-off"

type InputProps = Omit<
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">,
  "placeholder"
> & {
  label: string
  errors?: Record<string, unknown>
  touched?: Record<string, unknown>
  /** Field-level error message, rendered under this field (issue #351). */
  error?: string
  name: string
  topLabel?: string
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    { type, name, label, touched: _touched, required, topLabel, errors, error, ...props },
    ref
  ) => {
    const inputRef = React.useRef<HTMLInputElement>(null)
    const recordError = errors?.[name]
    const errorMessage =
      error ?? (typeof recordError === "string" ? recordError : undefined)
    const errorId = `${name.replace(/[^a-zA-Z0-9_-]/g, "-")}-error`
    const [showPassword, setShowPassword] = useState(false)
    const [inputType, setInputType] = useState(type)

    useEffect(() => {
      if (type === "password" && showPassword) {
        setInputType("text")
      }

      if (type === "password" && !showPassword) {
        setInputType("password")
      }
    }, [type, showPassword])

    useImperativeHandle(ref, () => inputRef.current!)

    return (
      <div className="flex flex-col w-full">
        {topLabel && (
          <Label className="mb-2 text-sm font-medium">{topLabel}</Label>
        )}
        <div className="flex relative z-0 w-full text-sm">
          <input
            type={inputType}
            id={name}
            name={name}
            placeholder=" "
            required={required}
            aria-invalid={errorMessage ? true : undefined}
            aria-describedby={errorMessage ? errorId : undefined}
            className={`pt-4 pb-1 block w-full h-11 px-4 mt-0 bg-paper-raised border rounded-specimen appearance-none focus:outline-none focus:ring-0 focus:border-paper-accent focus:shadow-borders-interactive-with-active text-paper-text hover:bg-paper-surface ${
              errorMessage ? "border-rose-500" : "border-paper-border"
            }`}
            {...props}
            ref={inputRef}
          />
          <label
            htmlFor={name}
            onClick={() => inputRef.current?.focus()}
            className="flex items-center justify-center mx-3 px-1 transition-all absolute duration-300 top-3 -z-1 origin-0 text-paper-muted"
          >
            {label}
            {required && <span className="text-rose-500">*</span>}
          </label>
          {type === "password" && (
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-paper-muted focus:outline-none transition-all duration-150 outline-none focus:text-paper-text absolute right-0 top-0 h-11 min-w-[44px] flex items-center justify-center"
            >
              {showPassword ? <Eye /> : <EyeOff />}
            </button>
          )}
        </div>
        {errorMessage && (
          <p
            id={errorId}
            className="mt-1 text-sm text-rose-600"
            data-testid={`${name}-error`}
          >
            {errorMessage}
          </p>
        )}
      </div>
    )
  }
)

Input.displayName = "Input"

export default Input
