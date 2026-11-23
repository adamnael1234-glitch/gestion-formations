import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { listerFormations } from '../api/formationService'
import { listerParticipants } from '../api/participantService'
import { creerInscription } from '../api/inscriptionService'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import PageHeader from '../components/PageHeader'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { formatDate } from '../utils/format'
import { getFormationStats } from '../utils/balance'
import { messageErreur, extraireErreurs } from '../api/axios'

const PARTICIPANT_VIDE = { nom: '', prenom: '', email: '', telephone: '', organisme: '' }

export default function InscriptionForm() {
  const navigate = useNavigate()
  const [participants, setParticipants] = useState([])
  const [formations, setFormations] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [mode, setMode] = useState('existant') // 'existant' | 'nouveau'
  const [participantId, setParticipantId] = useState('')
  const [nouveauParticipant, setNouveauParticipant] = useState(PARTICIPANT_VIDE)
  const [formationId, setFormationId] = useState('')
  const [erreur, setErreur] = useState('')
  const [erreursChamps, setErreursChamps] = useState({})

  useEffect(() => {
    Promise.all([
      listerParticipants({ page_size: 200 }),
      listerFormations({ page_size: 200, ordering: 'date_debut' }),
    ])
      .then(([p, f]) => {
        setParticipants(p.data.results || [])
        setFormations(f.data.results || [])
      })
      .catch(e => setErreur(messageErreur(e)))
      .finally(() => setLoading(false))
  }, [])

  const formation = formations.find(f => String(f.id) === String(formationId))
  const formationsTriees = getFormationStats(formations)
    .map(stat => formations.find(f => String(f.id) === String(stat.id)))
    .filter(Boolean)
  const placesDisponibles = formation ? formation.places_disponibles : null
  const formationPleine = formation && placesDisponibles === 0
  const formationFermee = formation && ['terminee', 'annulee'].includes(formation.statut)

  const majNouveau = (champ) => (e) =>
    setNouveauParticipant(prev => ({ ...prev, [champ]: e.target.value }))

  const participantValide = mode === 'existant'
    ? Boolean(participantId)
    : Boolean(nouveauParticipant.nom && nouveauParticipant.prenom && nouveauParticipant.email)

  const soumettre = async (e) => {
    e.preventDefault()
    setErreur('')
    setErreursChamps({})
    setSaving(true)
    try {
      const payload = { formation_id: Number(formationId) }
      if (mode === 'existant') {
        payload.participant_id = Number(participantId)
      } else {
        payload.participant = {
          nom: nouveauParticipant.nom.trim(),
          prenom: nouveauParticipant.prenom.trim(),
          email: nouveauParticipant.email.trim(),
          telephone: nouveauParticipant.telephone.trim(),
          organisme: nouveauParticipant.organisme.trim(),
        }
      }
      await creerInscription(payload)
      navigate('/formations')
    } catch (err) {
      const errs = extraireErreurs(err)
      if (errs.detail) {
        setErreur(errs.detail)
      } else {
        // Erreurs de validation DRF : { champ: [messages] } ou { participant: {...} }
        const aplatis = {}
        for (const [k, v] of Object.entries(errs)) {
          aplatis[k] = Array.isArray(v) ? v.join(', ') : (typeof v === 'object' ? JSON.stringify(v) : v)
        }
        setErreursChamps(aplatis)
        setErreur('Veuillez corriger les erreurs du formulaire.')
      }
    } finally {
      setSaving(false)
    }
  }

  const erreurChamp = (nom) => erreursChamps[nom] && (
    <div className="text-danger small mt-1">{erreursChamps[nom]}</div>
  )

  if (loading) return <Loader />

  return (
    <div className="row justify-content-center">
      <div className="col-lg-7">
        <PageHeader titleKey="page.inscription.titre" subtitleKey="page.inscription.sousTitre" />
        {erreur && <Alert type="danger" message={erreur} onClose={() => setErreur('')} />}

        <form onSubmit={soumettre} className="card shadow-sm">
          <div className="card-body">
            <div className="mb-3">
              <label className="form-label fw-bold">{texte('champ.participant')} *</label>
              <div className="d-flex gap-4">
                <div className="form-check">
                  <input
                    className="form-check-input" type="radio" name="modeParticipant"
                    id="modeExistant" checked={mode === 'existant'}
                    onChange={() => { setMode('existant'); setErreursChamps({}) }}
                  />
                  <label className="form-check-label" htmlFor="modeExistant">
                    {texte('form.participant.existant')}
                  </label>
                </div>
                <div className="form-check">
                  <input
                    className="form-check-input" type="radio" name="modeParticipant"
                    id="modeNouveau" checked={mode === 'nouveau'}
                    onChange={() => { setMode('nouveau'); setErreursChamps({}); setParticipantId('') }}
                  />
                  <label className="form-check-label" htmlFor="modeNouveau">
                    {texte('form.participant.nouveau')}
                  </label>
                </div>
              </div>
            </div>

            {mode === 'existant' ? (
              <div className="mb-3">
                <select className="form-select" value={participantId} onChange={e => setParticipantId(e.target.value)} required>
                  <option value="">— {texte('champ.participant')} —</option>
                  {participants.map(p => (
                    <option key={p.id} value={p.id}>{p.prenom} {p.nom} ({p.email})</option>
                  ))}
                </select>
                {erreurChamp('participant_id')}
              </div>
            ) : (
              <div className="border rounded p-3 mb-3 bg-light">
                <div className="row g-2">
                  <div className="col-md-6">
                    <label className="form-label">{texte('champ.nom')} *</label>
                    <input className="form-control" value={nouveauParticipant.nom} onChange={majNouveau('nom')} required />
                    {erreurChamp('participant.nom')}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">{texte('champ.prenom')} *</label>
                    <input className="form-control" value={nouveauParticipant.prenom} onChange={majNouveau('prenom')} required />
                    {erreurChamp('participant.prenom')}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">{texte('champ.email')} *</label>
                    <input type="email" className="form-control" value={nouveauParticipant.email} onChange={majNouveau('email')} required />
                    {erreurChamp('participant.email') || erreurChamp('email')}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">{texte('champ.telephone')}</label>
                    <input className="form-control" type="tel"
                      pattern="^(\+212|0)[5-7]\d{8}$"
                      title="Ex: 0612345678 ou +212612345678"
                      value={nouveauParticipant.telephone} onChange={majNouveau('telephone')} />
                    {erreurChamp('participant.telephone')}
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">{texte('champ.organisme')}</label>
                    <input className="form-control" value={nouveauParticipant.organisme} onChange={majNouveau('organisme')} />
                    {erreurChamp('participant.organisme')}
                  </div>
                </div>
              </div>
            )}

            <div className="mb-3">
              <label className="form-label"><Bilingue cle="champ.formation" inline /> *</label>
              <select className="form-select" value={formationId} onChange={e => setFormationId(e.target.value)} required>
                <option value="">— {texte('champ.formation')} —</option>
                {formationsTriees.map(f => {
                  const pleine = f.places_disponibles === 0
                  const fermee = ['terminee', 'annulee'].includes(f.statut)
                  const vide = (f.nb_inscrits_actifs ?? 0) === 0
                  const suffixe = pleine ? ' — COMPLETE' : fermee ? ` — ${f.statut}` : vide ? ' — 0 inscrit (À remplir)' : ''
                  return (
                    <option key={f.id} value={f.id} disabled={pleine || fermee}>
                      {f.titre} ({formatDate(f.date_debut)}){suffixe}
                    </option>
                  )
                })}
              </select>
              {erreurChamp('formation_id')}
            </div>

            {formation && (
              <div className="alert alert-info">
                <strong>{formation.titre}</strong><br />
                {texte('champ.periode')} : {formatDate(formation.date_debut)} → {formatDate(formation.date_fin)}<br />
                {texte('champ.places')} : <strong>{formation.nb_inscrits_actifs} / {formation.capacite}</strong>
                {placesDisponibles != null && (
                  <span className={formationPleine ? 'text-danger fw-bold' : 'text-success'}>
                    {' '}— {placesDisponibles} {texte('champ.places')}
                  </span>
                )}
                {formationFermee && <div className="text-danger mt-1">Cette formation ne peut plus recevoir d'inscriptions.</div>}
                {formationPleine && <div className="text-danger mt-1">Formation complète.</div>}
              </div>
            )}
          </div>
          <div className="card-footer d-flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={saving || !participantValide || !formationId || formationPleine || formationFermee}>
              {saving ? texte('form.enregistrement') : 'Inscrire'}
            </button>
            <button type="button" className="btn btn-outline-secondary" onClick={() => navigate('/formations')}>{texte('common.annuler')}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
