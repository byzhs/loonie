import { useEffect, useId, useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

/** A pop-up window. It closes with Esc or by clicking outside it. */
export function Modal({
  title,
  onClose,
  children
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Field({
  label,
  hint,
  children
}: {
  label: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="hint">{hint}</small>}
    </label>
  )
}

/** A small "i" that shows a short explanation when you hover over it or tab to it. */
export function InfoTip({ text }: { text: string }) {
  const id = useId()
  return (
    <span className="info-tip">
      <button type="button" className="info-tip-button" aria-label="More info" aria-describedby={id}>
        <Icon name="info" size={14} />
      </button>
      <span role="tooltip" id={id} className="info-tip-bubble">
        {text}
      </span>
    </span>
  )
}

/** A delete button that asks "Are you sure?" inline before acting. */
export function DeleteButton({ onConfirm, label = 'Delete' }: { onConfirm: () => void; label?: string }) {
  const [armed, setArmed] = useState(false)
  return armed ? (
    <button type="button" className="btn danger" onClick={onConfirm} onBlur={() => setArmed(false)} autoFocus>
      Click again to confirm
    </button>
  ) : (
    <button type="button" className="btn danger" onClick={() => setArmed(true)}>
      {label}
    </button>
  )
}

export function PageHeader({
  title,
  subtitle,
  action
}: {
  title: string
  subtitle?: ReactNode
  action?: ReactNode
}) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}

export function EmptyState({
  icon,
  title,
  children,
  action
}: {
  icon: IconName
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={20} />
      </div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}
