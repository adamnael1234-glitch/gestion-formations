import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { detailFormation, participantsFormation, placesFormation } from '../api/formationService'
import { annulerInscription } from '../api/inscriptionService'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import ConfirmModal from '../components/ConfirmModal'
import StatusBadge from '../components/StatusBadge'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { formatDate } from '../utils/format'
import { messageErreur } from '../api/axios'

export default function InscriptionsParFormation() {
  const { id } = useParams()
  const [formation, setFormation] = useState(null)
  const [participants, setParticipants] = useState([])
  const [places, setPlaces] = useState(null)
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [aAnnuler, setAAnnuler] = useState(null)

  const charger = () => {
    setLoading(true)
    Promise.all([
      detailFormation(id),
      participantsFormation(id),
      placesFormation(id),
    ])
      .then(([f, p, pl]) => {
        setFormation(f.data)
        setParticipants(p.data)
        setPlaces(pl)
      })
      .catch(e => setErreur(messageErreur(e)))
      .finally(() => setLoading(false))
  }

  useEffect(() => { charger() }, [id]) // eslint-disable-line

  const confirmerAnnulation = async () => {
    try {
      await annulerInscription(aAnnuler.inscription_id)
      setSucces(`Inscription de ${aAnnuler.participant.prenom} ${aAnnuler.participant.nom} annulée.`)
      setAAnnuler(null)
      charger()
    } catch (e) {
      setErreur(messageErreur(e))
      setAAnnuler(null)
    }
  }

  if (loading) return <Loader />
  if (erreur && !formation) return <Alert type="danger" message={erreur} />

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h2>{formation?.titre}</h2>
          <div className="text-muted">
            {formatDate(formation?.date_debut)} → {formatDate(formation?.date_fin)}
          </div>
          <Bilingue cle="page.inscription.sousTitre" className="bilingue-inline" />
        </div>
        <div className="d-flex gap-2">
          <StatusBadge type="formation" statut={formation?.statut} />
          <Link to={`/formations/${id}`} className="btn btn-outline-secondary">{texte('common.detail')}</Link>
        </div>
      </div>

      {erreur && <Alert type="danger" message={erreur} onClose={() => setErreur('')} />}
      {succes && <Alert type="success" message={succes} onClose={() => setSucces('')} />}

      {places && (
        <div className="card shadow-sm mb-3">
          <div className="card-body py-2 d-flex align-items-center gap-3">
            <span>{texte('champ.places')} : <strong>{places.occupees} / {places.capacite}</strong></span>
            <div className="progress flex-grow-1" style={{ height: 8 }}>
              <div className="progress-bar bg-success" style={{ width: `${(places.occupees / places.capacite) * 100}%` }} />
            </div>
            <span className="text-success fw-bold">{places.disponibles} {texte('champ.places')}</span>
          </div>
        </div>
      )}

      <div className="table-responsive">
        <table className="table table-hover">
          <thead>
            <tr><th>{texte('champ.participant')}</th><th>{texte('champ.email')}</th><th>{texte('champ.telephone')}</th><th>{texte('champ.organisme')}</th><th>{texte('champ.inscritLe')}</th><th>{texte('common.actions')}</th></tr>
          </thead>
          <tbody>
            {participants.length === 0 && (
              <tr><td colSpan="6" className="text-center text-muted py-4"><Bilingue cle="vide.aucunInscrit" className="bilingue-inline" /></td></tr>
            )}
            {participants.map(p => (
              <tr key={p.inscription_id}>
                <td>{p.participant.prenom} {p.participant.nom}</td>
                <td>{p.participant.email}</td>
                <td>{p.participant.telephone || '—'}</td>
                <td>{p.participant.organisme || '—'}</td>
                <td>{formatDate(p.date_inscription)}</td>
                <td>
                  <button className="btn btn-sm btn-outline-danger" onClick={() => setAAnnuler(p)}>
                    {texte('common.annuler')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        show={!!aAnnuler}
        onHide={() => setAAnnuler(null)}
        onConfirm={confirmerAnnulation}
        titre={texte('common.annuler')}
        message={aAnnuler && `Annuler l'inscription de ${aAnnuler.participant.prenom} ${aAnnuler.participant.nom} à cette formation ?`}
      />
    </div>
  )
}
