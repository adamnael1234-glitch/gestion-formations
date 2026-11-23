import { useEffect, useState } from 'react'
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, LineChart, Line, ResponsiveContainer, Legend, RadialBarChart, RadialBar,
} from 'recharts'
import { getStatistiques } from '../api/statistiquesService'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import StatCard from '../components/StatCard'
import PageHeader from '../components/PageHeader'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { BALANCE_COLORS, getFormationStats, getGlobalFillRate } from '../utils/balance'
import { messageErreur } from '../api/axios'

const COULEURS_STATUT = {
  planifiee: '#1F4E9C', en_cours: '#1B7A43', terminee: '#6F5B3D', annulee: '#7E131B',
}

export default function Statistiques() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    getStatistiques()
      .then(r => setStats(r.data))
      .catch(e => setErreur(messageErreur(e)))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <Loader />
  if (erreur) return <Alert type="danger" message={erreur} />
  if (!stats) return null

  const dataStatuts = Object.entries(stats.formations_par_statut).map(([name, value]) => ({
    name: texte(`statut.${name}`), value, couleur: COULEURS_STATUT[name],
  }))
  const dataMois = Object.entries(stats.inscriptions_par_mois || {}).map(([name, value]) => ({ name, value }))
  const jauge = [{ name: 'taux', value: stats.taux_presence_global, fill: '#1B7A43' }]
  const formationStats = getFormationStats(stats.repartition_participants_par_formation || [])
  const formationsVides = formationStats.filter(f => f.status === 'empty').length
  const tauxRemplissageGlobal = getGlobalFillRate(formationStats)
  const statutEquilibre = status => ({
    empty: 'vide',
    low: 'faible',
    ok: 'equilibre',
    full: 'presqueComplet',
    overbooked: 'surcapacite',
  })[status] || 'equilibre'

  return (
    <div>
      <PageHeader titleKey="page.statistiques.titre" subtitleKey="page.statistiques.sousTitre" />

      <div className="row g-3 mb-4">
        <div className="col-md-3"><StatCard titre={<Bilingue cle="stat.totalFormations" className="bilingue-inline" />} valeur={stats.total_formations} icon="▤" couleur="primary" /></div>
        <div className="col-md-3"><StatCard titre={<Bilingue cle="dashboard.totalFormateurs" className="bilingue-inline" />} valeur={stats.total_formateurs} icon="♙" couleur="info" /></div>
        <div className="col-md-3"><StatCard titre={<Bilingue cle="dashboard.totalParticipants" className="bilingue-inline" />} valeur={stats.total_participants} icon="☰" couleur="success" /></div>
        <div className="col-md-3"><StatCard titre={<Bilingue cle="dashboard.inscriptionsActives" className="bilingue-inline" />} valeur={stats.total_inscriptions_actives} icon="✎" couleur="warning" /></div>
      </div>

      <div className="card shadow-sm mb-4">
        <div className="card-header">
          <strong><Bilingue cle="balance.titre" className="bilingue-inline" /></strong>
        </div>
        <div className="card-body">
          <div className="row g-3 mb-4">
            <div className="col-6 col-lg-3">
              <div className="border rounded p-3 h-100">
                <div className="small text-muted"><Bilingue cle="balance.totalFormations" inline /></div>
                <strong className="fs-4">{formationStats.length}</strong>
              </div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="border rounded p-3 h-100">
                <div className="small text-muted"><Bilingue cle="balance.formationsVides" inline /></div>
                <strong className="fs-4">{formationsVides}</strong>
              </div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="border rounded p-3 h-100">
                <div className="small text-muted"><Bilingue cle="balance.tauxGlobal" inline /></div>
                <strong className="fs-4">{tauxRemplissageGlobal} %</strong>
              </div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="border rounded p-3 h-100">
                <div className="small text-muted"><Bilingue cle="balance.participantsNonAffectes" inline /></div>
                <strong className="fs-4">{stats.participants_non_affectes ?? 0}</strong>
              </div>
            </div>
          </div>

          {formationStats.length === 0 ? (
            <div className="text-muted"><Bilingue cle="balance.aucuneFormation" /></div>
          ) : (
            <div className="row g-3">
              {formationStats.map(f => {
                const color = BALANCE_COLORS[f.status]
                const largeur = Math.min(100, Math.max(0, f.taux))
                const couleurTexte = f.status === 'low' || f.status === 'full' ? '#3B2A1A' : '#fff'
                return (
                  <div className="col-12" key={f.id}>
                    <div className="border rounded p-3">
                      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-2">
                        <div>
                          <strong>{f.titre}</strong>
                          {f.titreAr && <div className="arabe" dir="rtl" lang="ar">{f.titreAr}</div>}
                        </div>
                        <span className="badge align-self-start align-self-sm-center" style={{ backgroundColor: color, color: couleurTexte }}>
                          <Bilingue cle={`balance.${statutEquilibre(f.status)}`} inline />
                        </span>
                      </div>
                      <div
                        className="progress"
                        role="progressbar"
                        aria-label={f.titre}
                        aria-valuenow={largeur}
                        aria-valuemin="0"
                        aria-valuemax="100"
                        style={{ height: 10 }}
                      >
                        <div className="progress-bar" style={{ width: `${largeur}%`, backgroundColor: color }} />
                      </div>
                      <div className="d-flex justify-content-between small text-muted mt-1">
                        <span>{f.inscrits} / {f.capacite}</span>
                        <span>{f.capacite > 0 ? `${f.taux} %` : '—'}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-lg-6">
          <div className="card shadow-sm h-100">
            <div className="card-header"><strong><Bilingue cle="stat.formationsParStatut" className="bilingue-inline" /></strong></div>
            <div className="card-body">
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={dataStatuts} dataKey="value" nameKey="name" outerRadius={100} label>
                    {dataStatuts.map((e, i) => <Cell key={i} fill={e.couleur} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
        <div className="col-lg-6">
          <div className="card shadow-sm h-100">
            <div className="card-header"><strong><Bilingue cle="stat.topFormations" className="bilingue-inline" /></strong></div>
            <div className="card-body">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stats.top_formations} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="titre" width={140} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="inscrits" fill="#A81E27" name={texte('stat.inscrits')} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="card shadow-sm h-100">
            <div className="card-header"><strong><Bilingue cle="stat.inscriptionsParMois" className="bilingue-inline" /></strong></div>
            <div className="card-body">
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={dataMois}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="value" stroke="#1F4E9C" strokeWidth={2} name={texte('stat.inscriptions')} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card shadow-sm h-100">
            <div className="card-header"><strong><Bilingue cle="stat.tauxPresenceGlobal" className="bilingue-inline" /></strong></div>
            <div className="card-body d-flex flex-column align-items-center">
              <ResponsiveContainer width="100%" height={220}>
                <RadialBarChart innerRadius="60%" outerRadius="100%" data={jauge} startAngle={90} endAngle={-270}>
                  <RadialBar background dataKey="value" cornerRadius={10} />
                  <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: 28, fontWeight: 'bold', fill: '#3B2A1A' }}>
                    {stats.taux_presence_global} %
                  </text>
                </RadialBarChart>
              </ResponsiveContainer>
              <p className="text-muted small mt-2">
                <Bilingue cle="stat.tauxRemplissageMoyen" className="bilingue-inline" /> : <strong>{stats.taux_remplissage_moyen} %</strong>
              </p>
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}
