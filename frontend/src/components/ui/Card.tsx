import type { HTMLAttributes, ReactNode } from 'react'

type CardProps = HTMLAttributes<HTMLElement> & {
  title?: string
  description?: string
  action?: ReactNode
}

export function Card({ title, description, action, className = '', children, ...props }: CardProps) {
  return (
    <section className={`surface-card ${className}`.trim()} {...props}>
      {(title || description || action) && (
        <header className="card-heading">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}
