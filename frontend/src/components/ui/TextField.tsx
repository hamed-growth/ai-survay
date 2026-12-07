import type { InputHTMLAttributes } from 'react'

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
  error?: string
}

export function TextField({ label, hint, error, id, className = '', ...props }: TextFieldProps) {
  const inputId = id ?? props.name
  return (
    <label className="field-label" htmlFor={inputId}>
      <span>{label}</span>
      <input
        id={inputId}
        className={`field-input ${error ? 'field-input-error' : ''} ${className}`.trim()}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        {...props}
      />
      {error && <span className="field-error" id={`${inputId}-error`}>{error}</span>}
      {!error && hint && <span className="field-hint" id={`${inputId}-hint`}>{hint}</span>}
    </label>
  )
}
