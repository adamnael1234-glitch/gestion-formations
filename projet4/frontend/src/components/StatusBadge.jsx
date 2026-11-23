import { texte } from '../i18n/textes'

const CLASSES_FORMATION = {
  planifiee: 'statut-planifiee',
  en_cours: 'statut-en_cours',
  terminee: 'statut-terminee',
  annulee: 'statut-annulee',
}

const CLASSES_INSCRIPTION = {
  active: 'bg-success',
  annulee: 'bg-danger',
}

export default function StatusBadge({ type = 'formation', statut }) {
  const cle = `statut.${statut}`
  const label = texte(cle)
  const classe = type === 'formation'
    ? CLASSES_FORMATION[statut] || 'bg-secondary'
    : CLASSES_INSCRIPTION[statut] || 'bg-secondary'
  return <span className={`badge ${classe}`}>{label === cle ? statut : label}</span>
}
