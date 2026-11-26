function indexCouleur(id, titre) {
  const idNumerique = Number(id)
  if (Number.isFinite(idNumerique) && idNumerique > 0) return (idNumerique * 137.508) % 360

  const valeur = String(titre || '').toLocaleLowerCase()
  let hash = 0
  for (let index = 0; index < valeur.length; index += 1) {
    hash = (hash * 31 + valeur.charCodeAt(index)) | 0
  }
  return ((Math.abs(hash) * 137.508) % 360)
}

export default function FormationSubjectLabel({ id, titre, className = '' }) {
  const couleur = indexCouleur(id, titre)

  return (
    <span className={`formation-subject-label ${className}`.trim()} style={{ '--subject-hue': couleur }}>
      <span className="formation-subject-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z" />
          <path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20M8 7h8M8 11h7" />
        </svg>
      </span>
      <span className="formation-subject-title">{titre}</span>
    </span>
  )
}
