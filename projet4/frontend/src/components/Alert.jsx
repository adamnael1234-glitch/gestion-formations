import { texte } from '../i18n/textes'

export default function Alert({ type = 'info', message, onClose }) {
  if (!message) return null
  return (
    <div className={`alert alert-${type} alert-dismissible fade show`} role="alert">
      {Array.isArray(message) ? message.join(' ') : message}
      {onClose && (
        <button type="button" className="btn-close" onClick={onClose} aria-label={texte('common.fermer')} />
      )}
    </div>
  )
}
