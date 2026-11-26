import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Modal, Button } from 'react-bootstrap'
import { detailFormation, participantsFormation, placesFormation, listerFormations } from '../api/formationService'
import { listerParticipants } from '../api/participantService'
import { annulerInscription, modifierInscription, reactiverInscription, listerInscriptions } from '../api/inscriptionService'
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
  const [annulees, setAnnulees] = useState([])
  const [aReactiver, setAReactiver] = useState(null)
  const [edition, setEdition] = useState(null) // { inscription_id, participant_id, formation_id }
  const [tousParticipants, setTousParticipants] = useState([])
  const [toutesFormations, setToutesFormations] = useState([])
  const [erreursEdition, setErreursEdition] = useState({})
  const [savingEdition, setSavingEdition] = useState(false)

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
    listerInscriptions({ formation: id, statut: 'annulee', page_size: 200 })
      .then(r => setAnnulees(r.data.results || []))
      .catch(() => {})
  }

  useEffect(() => { charger() }, [id]) // eslint-disable-line

  const ouvrirEdition = (p) => {
    setEdition({
      inscription_id: p.inscription_id,
      participant_id: p.participant.id,
      formation_id: Number(id),
      label: `${p.participant.prenom} ${p.participant.nom}`,
    })
    setErreursEdition({})
    if (tousParticipants.length === 0) {
      listerParticipants({ page_size: 200 })
        .then(r => setTousParticipants(r.data.results || []))
        .catch(() => {})
    }
    if (toutesFormations.length === 0) {
      listerFormations({ page_size: 200, ordering: 'date_debut' })
        .then(r => setToutesFormations(r.data.results || []))
        .catch(() => {})
    }
  }

  const sauvegarderEdition = async () => {
    setSavingEdition(true)
    setErreursEdition({})
    setErreur('')
    try {
      await modifierInscription(edition.inscription_id, {
        participant_id: Number(edition.participant_id),
        formation_id: Number(edition.formation_id),
      })
      setSucces(texte('message.inscriptionModifiee'))
      setEdition(null)
      charger()
    } catch (e) {
      const errs = e.response?.data
      if (errs && typeof errs === 'object' && !errs.detail) {
        setErreursEdition(errs)
      } else {
        setErreur(messageErreur(e))
        setEdition(null)
      }
    } finally {
      setSavingEdition(false)
    }
  }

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

  const confirmerReactivation = async () => {
    try {
      await reactiverInscription(aReactiver.id)
      setSucces(texte('message.inscriptionReactivee'))
      setAReactiver(null)
      charger()
    } catch (e) {
      setErreur(messageErreur(e))
      setAReactiver(null)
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
                  <div className="d-flex gap-2">
                    <button className="btn btn-sm btn-outline-primary" onClick={() => ouvrirEdition(p)}>
                      {texte('common.modifier')}
                    </button>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => setAAnnuler(p)}>
                      {texte('common.annuler')}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal show={!!edition} onHide={() => setEdition(null)}>
        <Modal.Header closeButton>
          <Modal.Title>{texte('common.modifier')} — {edition?.label}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {erreursEdition.detail && <Alert type="danger" message={erreursEdition.detail} />}
          <div className="mb-3">
            <label className="form-label"><Bilingue cle="champ.participant" inline /> *</label>
            <select
              className="form-select"
              value={edition?.participant_id || ''}
              onChange={e => setEdition({ ...edition, participant_id: e.target.value })}
            >
              {tousParticipants.map(p => (
                <option key={p.id} value={p.id}>{p.prenom} {p.nom} ({p.email})</option>
              ))}
            </select>
            {erreursEdition.participant_id && <div className="text-danger small">{erreursEdition.participant_id.join(' ')}</div>}
          </div>
          <div className="mb-3">
            <label className="form-label"><Bilingue cle="champ.formation" inline /> *</label>
            <select
              className="form-select"
              value={edition?.formation_id || ''}
              onChange={e => setEdition({ ...edition, formation_id: e.target.value })}
            >
              {toutesFormations.map(f => {
                const pleine = f.places_disponibles === 0 && Number(f.id) !== Number(edition?.formation_id)
                const fermee = ['terminee', 'annulee'].includes(f.statut) && Number(f.id) !== Number(edition?.formation_id)
                return (
                  <option key={f.id} value={f.id} disabled={pleine || fermee}>
                    {f.titre}{pleine ? ' — COMPLETE' : fermee ? ` — ${f.statut}` : ''}
                  </option>
                )
              })}
            </select>
            {erreursEdition.formation_id && <div className="text-danger small">{erreursEdition.formation_id.join(' ')}</div>}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setEdition(null)}>{texte('common.annuler')}</Button>
          <Button variant="primary" onClick={sauvegarderEdition} disabled={savingEdition || !edition?.participant_id || !edition?.formation_id}>
            {savingEdition ? texte('form.enregistrement') : texte('common.enregistrer')}
          </Button>
        </Modal.Footer>
      </Modal>

      {annulees.length > 0 && (
        <div className="mt-4">
          <h5 className="text-muted">{texte('statut.annulee')} ({annulees.length})</h5>
          <div className="table-responsive">
            <table className="table table-sm">
              <thead><tr><th>{texte('champ.participant')}</th><th>{texte('champ.email')}</th><th>{texte('common.actions')}</th></tr></thead>
              <tbody>
                {annulees.map(ins => (
                  <tr key={ins.id} className="text-muted">
                    <td>{ins.participant?.prenom} {ins.participant?.nom}</td>
                    <td>{ins.participant?.email}</td>
                    <td>
                      <button className="btn btn-sm btn-outline-success" onClick={() => setAReactiver(ins)}>
                        {texte('inscription.reactiver')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        show={!!aAnnuler}
        onHide={() => setAAnnuler(null)}
        onConfirm={confirmerAnnulation}
        titre={texte('common.annuler')}
        message={aAnnuler && `Annuler l'inscription de ${aAnnuler.participant.prenom} ${aAnnuler.participant.nom} à cette formation ?`}
      />
      <ConfirmModal
        show={!!aReactiver}
        onHide={() => setAReactiver(null)}
        onConfirm={confirmerReactivation}
        titre={texte('inscription.reactiver')}
        message={texte('inscription.confirmerReactivation')}
      />
    </div>
  )
}
