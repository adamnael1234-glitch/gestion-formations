import { useEffect, useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { detailFormation, creerFormation, modifierFormation } from '../api/formationService'
import { listerFormateurs } from '../api/formateurService'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import PageHeader from '../components/PageHeader'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { formatDate } from '../utils/format'
import { extraireErreurs, messageErreur } from '../api/axios'

const vide = {
  titre: '', description: '', duree: '', date_debut: '', date_fin: '',
  capacite: '', statut: 'planifiee', formateurs_ids: [],
}

export default function FormationForm() {
  const { id } = useParams()
  const edition = !!id
  const navigate = useNavigate()
  const [form, setForm] = useState(vide)
  const [formateurs, setFormateurs] = useState([])
  const [loading, setLoading] = useState(edition)
  const [saving, setSaving] = useState(false)
  const [erreurs, setErreurs] = useState({})
  const [erreurGlobale, setErreurGlobale] = useState('')

  useEffect(() => {
    listerFormateurs({ page_size: 100 }).then(r => setFormateurs(r.data.results || [])).catch(() => {})
    if (edition) {
      detailFormation(id).then(r => {
        const f = r.data
        setForm({
          titre: f.titre, description: f.description || '', duree: f.duree,
          date_debut: f.date_debut, date_fin: f.date_fin, capacite: f.capacite,
          statut: f.statut, formateurs_ids: (f.formateurs || []).map(x => x.id),
        })
      }).catch(e => setErreurGlobale(messageErreur(e))).finally(() => setLoading(false))
    }
  }, [id, edition])

  const set = (k, v) => {
    setForm(prev => ({ ...prev, [k]: v }))
    setErreurs(prev => { const n = { ...prev }; delete n[k]; return n })
  }

  const toggleFormateur = (fid) => {
    setForm(prev => ({
      ...prev,
      formateurs_ids: prev.formateurs_ids.includes(fid)
        ? prev.formateurs_ids.filter(x => x !== fid)
        : [...prev.formateurs_ids, fid],
    }))
  }

  const validerClient = () => {
    const errs = {}
    if (!form.titre.trim()) errs.titre = 'Le titre est requis.'
    if (!form.date_debut) errs.date_debut = 'La date de début est requise.'
    if (!form.date_fin) errs.date_fin = 'La date de fin est requise.'
    if (form.date_debut && form.date_fin && form.date_fin <= form.date_debut)
      errs.date_fin = 'La date de fin doit être postérieure à la date de début.'
    if (!form.capacite || Number(form.capacite) <= 0)
      errs.capacite = 'La capacité doit être strictement positive.'
    if (!form.duree || Number(form.duree) <= 0)
      errs.duree = 'La durée doit être positive (en heures).'
    setErreurs(errs)
    return Object.keys(errs).length === 0
  }

  const soumettre = async (e) => {
    e.preventDefault()
    if (!validerClient()) return
    setSaving(true)
    setErreurGlobale('')
    setErreurs({})
    const payload = {
      titre: form.titre.trim(),
      description: form.description,
      duree: Number(form.duree),
      date_debut: form.date_debut,
      date_fin: form.date_fin,
      capacite: Number(form.capacite),
      statut: form.statut,
      formateurs_ids: form.formateurs_ids,
    }
    try {
      if (edition) {
        await modifierFormation(id, payload)
      } else {
        await creerFormation(payload)
      }
      navigate('/formations')
    } catch (err) {
      const errs = extraireErreurs(err)
      if (errs.detail) setErreurGlobale(errs.detail)
      else setErreurs(errs)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Loader />

  const champErreur = (nom) => erreurs[nom] && (
    <div className="text-danger small mt-1">{Array.isArray(erreurs[nom]) ? erreurs[nom].join(' ') : erreurs[nom]}</div>
  )

  return (
    <div className="row justify-content-center">
      <div className="col-lg-8">
        <PageHeader titleKey={edition ? 'form.formation.modifier' : 'form.formation.nouvelle'} />
        {erreurGlobale && <Alert type="danger" message={erreurGlobale} onClose={() => setErreurGlobale('')} />}

        <form onSubmit={soumettre} className="card shadow-sm">
          <div className="card-body">
            <div className="mb-3">
              <label className="form-label"><Bilingue cle="champ.titre" inline /> *</label>
              <input className="form-control" value={form.titre} onChange={e => set('titre', e.target.value)} placeholder={texte('champ.titre')} />
              {champErreur('titre')}
            </div>
            <div className="mb-3">
              <label className="form-label"><Bilingue cle="champ.description" inline /></label>
              <textarea className="form-control" rows="3" value={form.description} onChange={e => set('description', e.target.value)} placeholder={texte('champ.description')} />
            </div>
            <div className="row g-3 mb-3">
              <div className="col-md-4">
                <label className="form-label"><Bilingue cle="champ.duree" inline /> *</label>
                <input type="number" min="1" className="form-control" value={form.duree} onChange={e => set('duree', e.target.value)} />
                {champErreur('duree')}
              </div>
              <div className="col-md-4">
                <label className="form-label"><Bilingue cle="champ.capacite" inline /> *</label>
                <input type="number" min="1" className="form-control" value={form.capacite} onChange={e => set('capacite', e.target.value)} />
                {champErreur('capacite')}
              </div>
              <div className="col-md-4">
                <label className="form-label"><Bilingue cle="champ.statut" inline /></label>
                <select className="form-select" value={form.statut} onChange={e => set('statut', e.target.value)}>
                  {['planifiee', 'en_cours', 'terminee', 'annulee'].map(s => (
                    <option key={s} value={s}>{texte(`statut.${s}`)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="row g-3 mb-3">
              <div className="col-md-6">
                <label className="form-label"><Bilingue cle="champ.dateDebut" inline /> *</label>
                <input type="date" className="form-control" value={form.date_debut} onChange={e => set('date_debut', e.target.value)} />
                {champErreur('date_debut')}
              </div>
              <div className="col-md-6">
                <label className="form-label"><Bilingue cle="champ.dateFin" inline /> *</label>
                <input type="date" className="form-control" value={form.date_fin} onChange={e => set('date_fin', e.target.value)} />
                {champErreur('date_fin')}
              </div>
            </div>
            <div className="mb-3">
              <label className="form-label d-block"><Bilingue cle="champ.formateurs" inline /></label>
              <div className="border rounded p-2" style={{ maxHeight: 180, overflowY: 'auto' }}>
                {formateurs.map(fo => (
                  <div key={fo.id} className="form-check">
                    <input
                      className="form-check-input" type="checkbox" id={`fo-${fo.id}`}
                      checked={form.formateurs_ids.includes(fo.id)}
                      onChange={() => toggleFormateur(fo.id)}
                    />
                    <label className="form-check-label" htmlFor={`fo-${fo.id}`}>
                      {fo.prenom} {fo.nom} — {fo.specialite || '—'}
                    </label>
                  </div>
                ))}
                {formateurs.length === 0 && <span className="text-muted small"><Bilingue cle="vide.aucunFormateur" className="bilingue-inline" /></span>}
              </div>
            </div>
          </div>
          <div className="card-footer d-flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? texte('form.enregistrement') : edition ? texte('common.enregistrer') : texte('form.creer')}
            </button>
            <Link to="/formations" className="btn btn-outline-secondary">{texte('common.annuler')}</Link>
          </div>
        </form>
      </div>
    </div>
  )
}
