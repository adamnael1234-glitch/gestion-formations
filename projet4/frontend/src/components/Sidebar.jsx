import { NavLink } from 'react-router-dom'
import Logo from './Logo'
import Bilingue from './Bilingue'
import { textes, texte } from '../i18n/textes'

const liens = [
  { to: '/', cle: 'nav.dashboard', icon: '⌂', end: true },
  { to: '/formations', cle: 'nav.formations', icon: '▤' },
  { to: '/formations/nouvelle', cle: 'nav.nouvelleFormation', icon: '✚' },
  { to: '/formateurs', cle: 'nav.formateurs', icon: '♙' },
  { to: '/participants', cle: 'nav.participants', icon: '☰' },
  { to: '/inscriptions/nouvelle', cle: 'nav.nouvelleInscription', icon: '✎' },
  { to: '/presences', cle: 'nav.presences', icon: '✓' },
  { to: '/statistiques', cle: 'nav.statistiques', icon: '◔' },
]

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-inner">
        <div className="sidebar-brand">
          <Logo height={54} />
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
              </NavLink>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <span className="arabe" dir="rtl" lang="ar">{texte('app.devise', 'ar')}</span>
        </div>
      </div>
    </aside>
  )
}
