import type { ReactNode } from 'react'

export function ConfirmDialog({
  title,
  children,
  confirmLabel = 'تأیید و ادامه',
  danger = false,
  busy = false,
  confirmDisabled = false,
  onCancel,
  onConfirm,
}: {
  title: string
  children: ReactNode
  confirmLabel?: string
  danger?: boolean
  busy?: boolean
  confirmDisabled?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel() }}>
      <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <div className="dialog-symbol">!</div>
        <h2 id="confirm-title">{title}</h2>
        <div className="dialog-body">{children}</div>
        <div className="dialog-actions"><button className="button button-secondary" onClick={onCancel} disabled={busy}>انصراف</button><button className={`button ${danger ? 'button-danger' : 'button-primary'}`} onClick={onConfirm} disabled={busy || confirmDisabled}>{busy ? 'در حال انجام…' : confirmLabel}</button></div>
      </section>
    </div>
  )
}
