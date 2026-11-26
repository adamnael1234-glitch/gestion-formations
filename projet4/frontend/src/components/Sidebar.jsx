import { NavLink, useLocation } from 'react-router-dom'
import Logo from './Logo'
import Bilingue from './Bilingue'
import { textes, texte } from '../i18n/textes'

const liens = [
  { to: '/', cle: 'nav.dashboard', icon: 'dashboard', end: true },
  { to: '/formations', cle: 'nav.formations', icon: 'formations', end: true },
  { to: '/formations/nouvelle', cle: 'nav.nouvelleFormation', icon: 'ajouter' },
  { to: '/formateurs', cle: 'nav.formateurs', icon: 'formateurs' },
  { to: '/participants', cle: 'nav.participants', icon: 'participants' },
  { to: '/inscriptions/nouvelle', cle: 'nav.nouvelleInscription', icon: 'inscription' },
  { to: '/presences', cle: 'nav.presences', icon: 'presences' },
  { to: '/statistiques', cle: 'nav.statistiques', icon: 'statistiques' },
]

function IconeSidebar({ nom }) {
  const proprietes = {
    viewBox: '0 0 24 24',
    width: 20,
    height: 20,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    focusable: 'false',
    'aria-hidden': 'true',
  }

  switch (nom) {
    case 'dashboard':
      return <svg {...proprietes}><path d="m3.5 10 8.5-7 8.5 7" /><path d="M5.5 9v11h13V9M9 20v-6h6v6" /></svg>
    case 'formations':
      return <svg {...proprietes}><path d="M6 3.5h8l4 4v13H6z" /><path d="M14 3.5v4h4M9 12h6M9 16h6" /></svg>
    case 'ajouter':
      return <svg {...proprietes}><path d="M12 5v14M5 12h14" /></svg>
    case 'formateurs':
      return <svg {...proprietes}><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.6-3.5 3.1-5.5 7-5.5s6.4 2 7 5.5" /></svg>
    case 'participants':
      return <svg {...proprietes}><path d="M16 20v-1.5c0-2-1.7-3.5-4-3.5H8c-2.3 0-4 1.5-4 3.5V20" /><circle cx="10" cy="8" r="3" /><path d="M16 5.5a3 3 0 0 1 0 5.8M18 15c1.5.5 2.5 1.7 2.5 3.5V20" /></svg>
    case 'inscription':
      return <svg {...proprietes}><path d="M13.5 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.5" /><path d="M8 4.5h5M9 11h4M9 15h2" /><path d="m15 8 4-4 2 2-4 4-3 1z" /></svg>
    case 'presences':
      return <svg {...proprietes}><path d="M8 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2" /><path d="M9 3h6v4H9zM8.5 14l2.2 2.2 4.8-5" /></svg>
    case 'statistiques':
      return <svg {...proprietes}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
    default:
      return null
  }
}

export default function Sidebar({ isCollapsed = false, onToggle }) {
  const { pathname } = useLocation()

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
                className={({ isActive }) => {
                  const dansFormations = l.to === '/formations'
                    && pathname.startsWith('/formations/')
                    && pathname !== '/formations/nouvelle'
                  return `sidebar-link ${isActive || dansFormations ? 'active' : ''}`
                }}
              >
                <span className="sidebar-icon"><IconeSidebar nom={l.icon} /></span>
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
