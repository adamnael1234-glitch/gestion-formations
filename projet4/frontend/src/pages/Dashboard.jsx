import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getStatistiques } from '../api/statistiquesService'
import { listerFormations } from '../api/formationService'
import StatCard from '../components/StatCard'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import StatusBadge from '../components/StatusBadge'
import Logo from '../components/Logo'
import Bilingue from '../components/Bilingue'
import { SeparateurZellige, ZelligeRosette } from '../components/Motifs'
import { texte } from '../i18n/textes'
import { formatDate } from '../utils/format'
import { BALANCE_COLORS, getFormationStats } from '../utils/balance'
import { messageErreur } from '../api/axios'

const fonctions = [
  { cle: 'dashboard.featurePlanifier', icon: 'planning' },
  { cle: 'dashboard.featureInscriptions', icon: 'inscription' },
  { cle: 'dashboard.featureParticipation', icon: 'participation' },
]

function IconeTableau({ nom }) {
  const proprietes = {
    viewBox: '0 0 24 24',
    width: 22,
    height: 22,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    focusable: 'false',
    'aria-hidden': 'true',
  }

  switch (nom) {
    case 'planning':
      return <svg {...proprietes}><rect x="3.5" y="5" width="17" height="16" rx="2.5" /><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" /></svg>
    case 'inscription':
      return <svg {...proprietes}><path d="M8 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" /><path d="M9 3h6v4H9zM8.5 12h4M8.5 16h3" /><path d="m15 7 2-2 3 3-7 7-3 1 1-3z" /></svg>
    case 'participation':
      return <svg {...proprietes}><circle cx="9" cy="8" r="3" /><path d="M3.5 20v-1.2A4.8 4.8 0 0 1 8.3 14h1.4a4.8 4.8 0 0 1 4.8 4.8V20M16 5.5a3 3 0 0 1 0 5.8M17 14.4a4.8 4.8 0 0 1 3.5 4.6V20" /></svg>
    case 'formations':
      return <svg {...proprietes}><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22z" /><path d="M4 4.5v15A2.5 2.5 0 0 1 6.5 17H20M8 6h8M8 10h8" /></svg>
    case 'formateurs':
      return <svg {...proprietes}><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.6-3.5 3.1-5.5 7-5.5s6.4 2 7 5.5" /></svg>
    case 'participants':
      return <svg {...proprietes}><path d="M16 20v-1.5c0-2-1.7-3.5-4-3.5H8c-2.3 0-4 1.5-4 3.5V20" /><circle cx="10" cy="8" r="3" /><path d="M16 5.5a3 3 0 0 1 0 5.8M18 15c1.5.5 2.5 1.7 2.5 3.5V20" /></svg>
    default:
      return null
  }
}

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [formations, setFormations] = useState([])
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const heroRef = useRef(null)
  const formationStats = getFormationStats(stats?.repartition_participants_par_formation || [])

  useEffect(() => {
    Promise.all([
      getStatistiques(),
      listerFormations({ ordering: 'date_debut', page_size: 5, statut__in: 'planifiee,en_cours' }),
    ])
      .then(([s, f]) => {
        setStats(s.data)
        setFormations(f.data.results || [])
      })
      .catch(e => setErreur(messageErreur(e)))
      .finally(() => setLoading(false))
  }, [])


  useEffect(() => {
    const hero = heroRef.current
    if (!hero || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    let frame = 0
    const suivreDefilement = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const rect = hero.getBoundingClientRect()
        const progression = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / (window.innerHeight + rect.height)))
        hero.style.setProperty('--parallax-y', `${(progression - 0.5) * 24}px`)
      })
    }

    suivreDefilement()
    window.addEventListener('scroll', suivreDefilement, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', suivreDefilement)
    }
  }, [loading, erreur])

  const suivreCurseur = event => {
    if (event.pointerType === 'touch') return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = (event.clientY - rect.top) / rect.height
    event.currentTarget.style.setProperty('--pointer-x', `${x * 100}%`)
    event.currentTarget.style.setProperty('--pointer-y', `${y * 100}%`)
    event.currentTarget.style.setProperty('--tile-x', `${(x - 0.5) * -14}px`)
    event.currentTarget.style.setProperty('--tile-y', `${(y - 0.5) * -14}px`)
  }

  const recentrerCurseur = event => {
    event.currentTarget.style.setProperty('--pointer-x', '50%')
    event.currentTarget.style.setProperty('--pointer-y', '50%')
    event.currentTarget.style.setProperty('--tile-x', '0px')
    event.currentTarget.style.setProperty('--tile-y', '0px')
  }

  if (loading) return <Loader />
  if (erreur) return <Alert type="danger" message={erreur} />

  return (
    <div className="dashboard-page dashboard-zellige-home">
      <section
        ref={heroRef}
        className="dashboard-hero"
        onPointerMove={suivreCurseur}
        onPointerLeave={recentrerCurseur}
        aria-labelledby="dashboard-welcome-title"
      >
        <ZelligeRosette className="dashboard-hero-rosette" />
        <div className="dashboard-hero-content">
          <div className="dashboard-welcome">
            <div className="dashboard-welcome-copy">
              <div className="dashboard-eyebrow">
                <span className="dashboard-eyebrow-mark" aria-hidden="true" />
                <Bilingue cle="app.nomCentre" className="dashboard-eyebrow-label" />
              </div>
              <p className="dashboard-welcome-ar arabe" dir="rtl" lang="ar">{texte('dashboard.bienvenue', 'ar')}</p>
              <h1 id="dashboard-welcome-title">{texte('dashboard.bienvenue', 'fr')}</h1>
              <p className="dashboard-intro"><Bilingue cle="dashboard.accroche" /></p>
              <div className="dashboard-hero-actions">
                <Link to="/formations/nouvelle" className="dashboard-cta-primary">
                  <Bilingue cle="nav.nouvelleFormation" />
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
                </Link>
                <Link to="/formations" className="dashboard-cta-secondary">
                  <Bilingue cle="nav.formations" />
                </Link>
              </div>
              <div className="dashboard-features">
                {fonctions.map(({ cle, icon }) => (
                  <div className="dashboard-feature" key={cle}>
                    <span className="dashboard-feature-icon"><span className="dashboard-feature-pattern" aria-hidden="true" /><span className="dashboard-feature-glyph"><IconeTableau nom={icon} /></span></span>
                    <Bilingue cle={cle} />
                  </div>
                ))}
              </div>
            </div>
            <div className="dashboard-logo-arch" aria-label={texte('app.nomCentre', 'fr')}>
              <span className="dashboard-seal-number" aria-hidden="true">01</span>
              <span className="dashboard-logo-orbit dashboard-logo-orbit-outer" aria-hidden="true" />
              <span className="dashboard-logo-orbit dashboard-logo-orbit-inner" aria-hidden="true" />
              <Logo className="dashboard-logo" height={150} />
              <div className="dashboard-logo-caption"><Bilingue cle="app.nomCentre" /></div>
            </div>
          </div>
          <div className="dashboard-hero-footnote">
            <span className="dashboard-footnote-rule" aria-hidden="true" />
            <span className="arabe" dir="rtl" lang="ar">{texte('app.devise', 'ar')}</span>
            <span className="dashboard-footnote-dot" aria-hidden="true" />
            <span>{texte('app.nomCentre', 'fr')}</span>
          </div>
        </div>
      </section>

      <SeparateurZellige className="dashboard-divider" motif="/zellige-mandala.png" />

      <div className="dashboard-bento-kpis">
        <div><StatCard titre={<Bilingue cle="dashboard.totalFormations" inline />} valeur={stats.total_formations} icon={<IconeTableau nom="formations" />} couleur="primary" /></div>
        <div><StatCard titre={<Bilingue cle="dashboard.totalFormateurs" inline />} valeur={stats.total_formateurs} icon={<IconeTableau nom="formateurs" />} couleur="info" /></div>
        <div><StatCard titre={<Bilingue cle="dashboard.totalParticipants" inline />} valeur={stats.total_participants} icon={<IconeTableau nom="participants" />} couleur="success" /></div>
        <div><StatCard titre={<Bilingue cle="dashboard.inscriptionsActives" inline />} valeur={stats.total_inscriptions_actives} icon={<IconeTableau nom="inscription" />} couleur="warning" /></div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card shadow-sm h-100"><div className="card-body">
            <h2 className="h6 text-muted"><Bilingue cle="dashboard.tauxRemplissage" inline /></h2>
            <div className="dashboard-metric-value">{stats.taux_remplissage_moyen}%</div>
            <div className="progress mt-2" role="progressbar" aria-label={texte('dashboard.tauxRemplissage')} aria-valuenow={stats.taux_remplissage_moyen} aria-valuemin="0" aria-valuemax="100">
              <div className="progress-bar" style={{ width: `${Math.min(100, stats.taux_remplissage_moyen)}%` }} />
            </div>
          </div></div>
        </div>
        <div className="col-md-4">
          <div className="card shadow-sm h-100"><div className="card-body">
            <h2 className="h6 text-muted"><Bilingue cle="dashboard.tauxPresence" inline /></h2>
            <div className="dashboard-metric-value dashboard-metric-value--success">{stats.taux_presence_global}%</div>
            <div className="progress mt-2" role="progressbar" aria-label={texte('dashboard.tauxPresence')} aria-valuenow={stats.taux_presence_global} aria-valuemin="0" aria-valuemax="100">
              <div className="progress-bar bg-success" style={{ width: `${stats.taux_presence_global}%` }} />
            </div>
          </div></div>
        </div>
        <div className="col-md-4">
          <div className="card shadow-sm h-100"><div className="card-body">
            <h2 className="h6 text-muted"><Bilingue cle="dashboard.repartitionStatut" inline /></h2>
            {Object.entries(stats.formations_par_statut).map(([k, v]) => (
              <div key={k} className="d-flex justify-content-between small py-1">
                <Bilingue cle={`statut.${k}`} inline />
                <strong>{v}</strong>
              </div>
            ))}
          </div></div>
        </div>
      </div>

      <div className="card shadow-sm mb-4">
        <div className="card-header d-flex justify-content-between align-items-center gap-2">
          <strong><Bilingue cle="balance.titre" className="bilingue-inline" /></strong>
        </div>
        <div className="card-body">
          <div className="row g-3">
            {formationStats.map(f => {
              const pct = Math.min(100, Math.max(0, f.taux))
              const color = BALANCE_COLORS[f.status]
              return (
                <div className="col-md-6 col-xl-4" key={f.id}>
                  <div className="border rounded p-2 h-100">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <strong className="small text-truncate" style={{ maxWidth: '75%' }}>{f.titre}</strong>
                      <span
                        className="badge"
                        style={{ backgroundColor: color, color: f.status === 'low' || f.status === 'full' ? '#3B2A1A' : '#fff' }}
                      >
                        {f.inscrits}/{f.capacite}
                      </span>
                    </div>
                    <div className="progress" style={{ height: 8 }}>
                      <div className="progress-bar" style={{ width: `${pct}%`, backgroundColor: color }} />
                    </div>
                    <small className="text-muted">
                      <Bilingue cle={`balance.${f.status === 'empty' ? 'vide' : f.status === 'low' ? 'faible' : f.status === 'full' ? 'presqueComplet' : f.status === 'overbooked' ? 'surcapacite' : 'equilibre'}`} inline />
                      {' · '}{f.taux} %
                    </small>
                  </div>
                </div>
              )
            })}
            {formationStats.length === 0 && (
              <div className="col-12 text-muted"><Bilingue cle="balance.aucuneFormation" /></div>
            )}
          </div>
        </div>
      </div>

      <div className="card shadow-sm">
        <div className="card-header d-flex justify-content-between align-items-center gap-2">
          <strong><Bilingue cle="dashboard.formationsAVenir" inline /></strong>
          <Link to="/formations" className="btn btn-sm btn-outline-primary">{texte('common.voirTout')}</Link>
        </div>
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead><tr>
              <th>{texte('champ.titre')}</th><th>{texte('champ.dateDebut')}</th><th>{texte('champ.dateFin')}</th><th>{texte('champ.places')}</th><th>{texte('champ.statut')}</th><th><span className="visually-hidden">{texte('common.actions')}</span></th>
            </tr></thead>
            <tbody>
              {formations.length === 0 && (
                <tr><td colSpan="6" className="text-center text-muted py-4"><Bilingue cle="dashboard.aucuneFormation" inline /></td></tr>
              )}
              {formations.map(f => (
                <tr key={f.id}>
                  <td>{f.titre}</td><td>{formatDate(f.date_debut)}</td><td>{formatDate(f.date_fin)}</td>
                  <td>
                    {f.nb_inscrits_actifs}/{f.capacite}
                    <div className="progress" aria-hidden="true" style={{ height: 6 }}>
                      <div className="progress-bar" style={{ width: `${f.capacite ? (f.nb_inscrits_actifs / f.capacite) * 100 : 0}%` }} />
                    </div>
                  </td>
                  <td><StatusBadge type="formation" statut={f.statut} /></td>
                  <td><Link to={`/formations/${f.id}`} className="btn btn-sm btn-outline-secondary">{texte('common.detail')}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
