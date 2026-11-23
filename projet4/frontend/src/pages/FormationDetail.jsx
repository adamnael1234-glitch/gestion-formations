import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { detailFormation, placesFormation } from '../api/formationService'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import StatusBadge from '../components/StatusBadge'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { formatDate } from '../utils/format'
import { messageErreur } from '../api/axios'

export default function FormationDetail() {
  const { id } = useParams()
  const [formation, setFormation] = useState(null)
  const [places, setPlaces] = useState(null)
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    Promise.all([detailFormation(id), placesFormation(id)])
      .then(([f, p]) => { setFormation(f.data); setPlaces(p.data) })
      .catch(e => setErreur(messageErreur(e)))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <Loader />
  if (erreur) return <Alert type="danger" message={erreur} />
  if (!formation) return null

  const pct = places ? Math.min(100, (places.occupees / places.capacite) * 100) : 0

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h2>{formation.titre}</h2>
          <Bilingue cle="page.formations.sousTitre" className="bilingue-inline" />
        </div>
        <div className="d-flex gap-2">
          <StatusBadge type="formation" statut={formation.statut} />
          <Link to={`/formations/${id}/modifier`} className="btn btn-sm btn-outline-secondary">{texte('common.modifier')}</Link>
          <Link to={`/formations/${id}/participants`} className="btn btn-sm btn-primary">{texte('nav.participants')}</Link>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-8">
          <div className="card shadow-sm mb-3">
            <div className="card-body">
              <h5 className="card-title"><Bilingue cle="champ.description" inline /></h5>
              <p className="card-text text-muted">{formation.description || texte('vide.aucuneDescription')}</p>
              <dl className="row mb-0">
                <dt className="col-sm-4"><Bilingue cle="champ.dureeHeures" inline /></dt><dd className="col-sm-8">{formation.duree} {texte('champ.dureeHeures')}</dd>
                <dt className="col-sm-4"><Bilingue cle="champ.periode" inline /></dt>
                <dd className="col-sm-8">{formatDate(formation.date_debut)} → {formatDate(formation.date_fin)}</dd>
              </dl>
            </div>
          </div>
          <div className="card shadow-sm">
            <div className="card-body">
              <h5 className="card-title"><Bilingue cle="champ.formateurs" inline /></h5>
              {formation.formateurs?.length ? (
                <ul className="list-group list-group-flush">
                  {formation.formateurs.map(f => (
                    <li key={f.id} className="list-group-item px-0">
                      <strong>{f.prenom} {f.nom}</strong> — {f.specialite || '—'}
                      <div className="text-muted small">{f.email} {f.telephone && `· ${f.telephone}`}</div>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-muted mb-0"><Bilingue cle="vide.aucunFormateurAssigne" className="bilingue-inline" /></p>}
            </div>
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card shadow-sm">
            <div className="card-body">
              <h5 className="card-title"><Bilingue cle="champ.places" inline /></h5>
              {places && (
                <>
                  <div className="d-flex justify-content-between mb-2">
                    <span>{places.occupees} {texte('statut.active')}</span>
                    <span className="fw-bold">{places.disponibles} {texte('champ.places')}</span>
                  </div>
                  <div className="progress" style={{ height: 12 }}>
                    <div className={`progress-bar ${pct >= 100 ? 'bg-danger' : 'bg-success'}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-muted small mt-2">{texte('champ.capacite')} : {places.capacite} {texte('nav.participants')}</div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
