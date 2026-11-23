import Bilingue from './Bilingue'
import { texte } from '../i18n/textes'

export default function PageHeader({ titleKey, subtitleKey, actions }) {
  return (
    <div className="page-header">
      <div>
        <div>
          <h1 className="mb-0">{texte(titleKey, 'fr')}</h1>
          <p className="page-title-arabe arabe mb-0" dir="rtl" lang="ar">{texte(titleKey, 'ar')}</p>
        </div>
        {subtitleKey && <p className="page-subtitle mb-0"><Bilingue cle={subtitleKey} className="bilingue-inline" /></p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}
