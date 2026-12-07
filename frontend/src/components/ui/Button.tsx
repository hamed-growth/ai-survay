import type { ButtonHTMLAttributes, ReactNode } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  icon?: ReactNode
}

export function Button({ variant = 'secondary', icon, className = '', children, ...props }: ButtonProps) {
  const classes: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'button button-primary',
    secondary: 'button button-secondary',
    ghost: 'button button-ghost',
    danger: 'button button-danger',
  }
  return (
    <button className={`${classes[variant]} ${className}`.trim()} {...props}>
      {icon}
      {children}
    </button>
  )
}
