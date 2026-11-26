import Logo from './Logo'
import Bilingue from './Bilingue'
import { texte } from '../i18n/textes'
import { Link } from 'react-router-dom'
import { Frise } from './Motifs'
import { useAuth } from '../auth/AuthContext'

export default function Navbar({ sidebarCollapsed = false, onToggleSidebar }) {
  const { user, logout } = useAuth()
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const dateAr = new Date().toLocaleDateString('ar-MA', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <header className="navbar-moroccan">
      <Frise />
      <div className="d-flex align-items-center justify-content-between gap-3 py-2">
        <div className="d-flex align-items-center gap-2">
          {onToggleSidebar && (
            <button
              type="button"
              className="btn btn-sm btn-outline-light navbar-toggle"
              onClick={onToggleSidebar}
              aria-label={sidebarCollapsed ? 'Déplier le menu' : 'Replier le menu'}
              title={sidebarCollapsed ? 'Déplier le menu' : 'Replier le menu'}
            >
              ☰
            </button>
          )}
          <Link className="navbar-brand d-flex align-items-center gap-3 text-decoration-none" to="/">
            <Logo height={46} />
            <Bilingue cle="app.titre" className="bilingue-inline" />
          </Link>
        </div>
        <div className="d-flex align-items-center gap-3">
          {user && (
            <div className="d-flex align-items-center gap-2">
              <span className="navbar-user">{user.username}</span>
              <button className="btn btn-sm navbar-logout" onClick={logout}>
                {texte('auth.deconnexion')}
              </button>
            </div>
          )}
          <div className="navbar-date">
            <strong>{date}</strong>
            <span className="arabe" dir="rtl" lang="ar">{dateAr}</span>
            <span className="d-none d-md-inline">{texte('app.nomCentre', 'fr')}</span>
          </div>
        </div>
      </div>
    </header>
  )
}
