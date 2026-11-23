import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getStatistiques } from '../api/statistiquesService'
import { listerFormations } from '../api/formationService'
import StatCard from '../components/StatCard'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import StatusBadge from '../components/StatusBadge'
import Logo from '../components/Logo'
import Bilingue from '../components/Bilingue'
import { SeparateurZellige } from '../components/Motifs'
import { texte } from '../i18n/textes'
import { formatDate } from '../utils/format'
import { BALANCE_COLORS, getFormationStats } from '../utils/balance'
import { messageErreur } from '../api/axios'

const fonctions = [
  { cle: 'dashboard.featurePlanifier', icon: '✦' },
  { cle: 'dashboard.featureInscriptions', icon: '✎' },
  { cle: 'dashboard.featureParticipation', icon: '✓' },
]

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [formations, setFormations] = useState([])
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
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

  if (loading) return <Loader />
  if (erreur) return <Alert type="danger" message={erreur} />

  return (
    <div className="dashboard-page">
      <section className="dashboard-hero">
        <div className="dashboard-hero-content">
          <div className="dashboard-welcome">
            <div className="dashboard-logo-arch"><Logo className="dashboard-logo" height={118} /></div>
            <div>
              <p className="dashboard-welcome-ar arabe" dir="rtl" lang="ar">{texte('dashboard.bienvenue', 'ar')}</p>
              <h1>{texte('dashboard.bienvenue', 'fr')}</h1>
              <p className="dashboard-intro"><Bilingue cle="dashboard.accroche" /></p>
            </div>
          </div>
          <div className="dashboard-features">
            {fonctions.map(({ cle, icon }) => (
              <div className="dashboard-feature" key={cle}>
                <span className="dashboard-feature-icon" aria-hidden="true">{icon}</span>
                <Bilingue cle={cle} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <SeparateurZellige className="dashboard-divider" />

      <div className="row g-3 mb-4">
        <div className="col-md-6 col-xl-3"><StatCard titre={<Bilingue cle="dashboard.totalFormations" inline />} valeur={stats.total_formations} icon="▤" couleur="primary" /></div>
        <div className="col-md-6 col-xl-3"><StatCard titre={<Bilingue cle="dashboard.totalFormateurs" inline />} valeur={stats.total_formateurs} icon="♙" couleur="info" /></div>
        <div className="col-md-6 col-xl-3"><StatCard titre={<Bilingue cle="dashboard.totalParticipants" inline />} valeur={stats.total_participants} icon="◉" couleur="success" /></div>
        <div className="col-md-6 col-xl-3"><StatCard titre={<Bilingue cle="dashboard.inscriptionsActives" inline />} valeur={stats.total_inscriptions_actives} icon="✎" couleur="warning" /></div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card shadow-sm h-100"><div className="card-body">
            <h2 className="h6 text-muted"><Bilingue cle="dashboard.tauxRemplissage" inline /></h2>
            <div className="display-6 fw-bold text-primary">{stats.taux_remplissage_moyen} %</div>
            <div className="progress mt-2" role="progressbar" aria-label={texte('dashboard.tauxRemplissage')} aria-valuenow={stats.taux_remplissage_moyen} aria-valuemin="0" aria-valuemax="100">
              <div className="progress-bar" style={{ width: `${Math.min(100, stats.taux_remplissage_moyen)}%` }} />
            </div>
          </div></div>
        </div>
        <div className="col-md-4">
          <div className="card shadow-sm h-100"><div className="card-body">
            <h2 className="h6 text-muted"><Bilingue cle="dashboard.tauxPresence" inline /></h2>
            <div className="display-6 fw-bold text-success">{stats.taux_presence_global} %</div>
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
