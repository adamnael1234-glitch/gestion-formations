export function formatDate(d) {
  if (!d) return '—'
  const [y, m, j] = String(d).split('-')
  return `${j}/${m}/${y}`
}

export function formatPourcentage(valeur) {
  if (valeur === null || valeur === undefined) return '—'
  return `${Number(valeur).toFixed(2)} %`
}

export const STATUT_FORMATION = {
  planifiee: { label: 'Planifiée', classe: 'bg-primary' },
  en_cours: { label: 'En cours', classe: 'bg-success' },
  terminee: { label: 'Terminée', classe: 'bg-secondary' },
  annulee: { label: 'Annulée', classe: 'bg-danger' },
}

export const STATUT_INSCRIPTION = {
  active: { label: 'Active', classe: 'bg-success' },
  annulee: { label: 'Annulée', classe: 'bg-danger' },
}
