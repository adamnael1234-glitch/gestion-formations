import { texte } from '../i18n/textes'

export default function Loader({ texte: libelle }) {
  const label = libelle || texte('common.chargement')
  return (
    <div className="d-flex justify-content-center align-items-center py-5">
      <div className="spinner-border text-primary" role="status">
        <span className="visually-hidden">{label}</span>
      </div>
      <span className="ms-3 text-muted">{label}</span>
    </div>
  )
}
