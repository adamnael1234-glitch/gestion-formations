import Logo from './Logo'
import Bilingue from './Bilingue'
import { texte } from '../i18n/textes'
import { Frise } from './Motifs'

export default function Footer() {
  return (
    <footer className="app-footer">
      <Frise className="frise-bas" />
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 py-3">
        <div className="d-flex align-items-center gap-3">
          <Logo height={44} />
          <Bilingue cle="app.nomCentre" inline />
        </div>
        <div className="text-md-end">
          <span className="footer-devise">{texte('app.devise', 'ar')}</span>
          <div className="small opacity-75">© 2026 — {texte('app.titre', 'fr')}</div>
        </div>
      </div>
    </footer>
  )
}
