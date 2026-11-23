import { NavLink } from 'react-router-dom'
import Logo from './Logo'
import Bilingue from './Bilingue'
import { textes, texte } from '../i18n/textes'

const liens = [
  { to: '/', cle: 'nav.dashboard', icon: '⌂', end: true },
  { to: '/formations', cle: 'nav.formations', icon: '▤', end: true },
  { to: '/formations/nouvelle', cle: 'nav.nouvelleFormation', icon: '✚' },
  { to: '/formateurs', cle: 'nav.formateurs', icon: '♙' },
  { to: '/participants', cle: 'nav.participants', icon: '☰' },
  { to: '/inscriptions/nouvelle', cle: 'nav.nouvelleInscription', icon: '✎' },
  { to: '/presences', cle: 'nav.presences', icon: '✓' },
  { to: '/statistiques', cle: 'nav.statistiques', icon: '◔' },
]

export default function Sidebar({ isCollapsed = false, onToggle }) {
  return (
    <aside className={`sidebar ${isCollapsed ? 'sidebar-collapsed' : ''}`}>
      <div className="sidebar-inner">
        <div className="sidebar-brand">
          <Logo height={isCollapsed ? 36 : 54} />
          <Bilingue cle="app.nomCentre" className="bilingue-inline" />
        </div>

        <nav className="sidebar-nav" aria-label="Navigation principale">
          {liens.map(l => {
            const item = textes[l.cle]
            return (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              >
                <span className="sidebar-icon" aria-hidden="true">{l.icon}</span>
                <span className="sidebar-label">
                  <span className="d-block fw-semibold">{item.fr}</span>
                  <small className="arabe" dir="rtl" lang="ar">{item.ar}</small>
                </span>
                <span className="sidebar-flyout" aria-hidden="true">{item.fr}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <span className="arabe" dir="rtl" lang="ar">{texte('app.devise', 'ar')}</span>
        </div>
      </div>

      {onToggle && (
        <button
          type="button"
          className="sidebar-toggle-float"
          onClick={onToggle}
          aria-label={isCollapsed ? 'Déplier le menu' : 'Replier le menu'}
          title={isCollapsed ? 'Déplier le menu' : 'Replier le menu'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
      )}
    </aside>
  )
}
