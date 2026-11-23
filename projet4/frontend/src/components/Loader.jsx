import Logo from './Logo'
import { texte } from '../i18n/textes'

export default function Loader({ texte: libelle }) {
  const label = libelle || texte('common.chargement')
  return (
    <div className="d-flex flex-column justify-content-center align-items-center py-5">
      <Logo height={72} className="mb-3 opacity-75" />
      <div className="spinner-border text-primary" role="status">
        <span className="visually-hidden">{label}</span>
      </div>
      <span className="ms-3 mt-2 text-muted">{label}</span>
    </div>
  )
}
