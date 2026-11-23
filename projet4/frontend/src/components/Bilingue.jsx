import { texte } from '../i18n/textes'

export default function Bilingue({ cle, className = '', inline = false }) {
  const fr = texte(cle, 'fr')
  const ar = texte(cle, 'ar')

  return (
    <span className={`${inline ? 'bilingue-inline' : 'bilingue'} ${className}`.trim()}>
      <span className="fr">{fr}</span>
      <span className="arabe" dir="rtl" lang="ar">{ar}</span>
    </span>
  )
}
