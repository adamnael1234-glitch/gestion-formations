import { useEffect, useState, useCallback } from 'react'
import { listerFormations } from '../api/formationService'
import { listerPresences, creerPresence, modifierPresence } from '../api/presenceService'
import { participantsFormation } from '../api/formationService'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import Pagination from '../components/Pagination'
import PageHeader from '../components/PageHeader'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { formatDate } from '../utils/format'
import { messageErreur } from '../api/axios'

export default function PresenceManagement() {
  const [formations, setFormations] = useState([])
  const [formationId, setFormationId] = useState('')
  const [dateSeance, setDateSeance] = useState('')
  const [inscrits, setInscrits] = useState([])
  const [presencesMap, setPresencesMap] = useState({})
  const [saisie, setSaisie] = useState({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')

  const [historique, setHistorique] = useState({ results: [], count: 0 })
  const [pageHist, setPageHist] = useState(1)
  const [filtreHistFormation, setFiltreHistFormation] = useState('')

  useEffect(() => {
    listerFormations({ page_size: 200, ordering: '-date_debut' })
      .then(r => setFormations(r.data.results || []))
      .catch(e => setErreur(messageErreur(e)))
  }, [])

  const chargerHistorique = useCallback(() => {
    const params = { page: pageHist, ordering: '-date_seance' }
    if (filtreHistFormation) params['inscription__formation'] = filtreHistFormation
    listerPresences(params)
      .then(r => setHistorique(r.data))
      .catch(e => setErreur(messageErreur(e)))
  }, [pageHist, filtreHistFormation])

  useEffect(() => { chargerHistorique() }, [chargerHistorique])

  useEffect(() => {
    if (!formationId || !dateSeance) {
      setInscrits([])
      setPresencesMap({})
      return
    }
    setLoading(true)
    Promise.all([
      participantsFormation(formationId),
      listerPresences({ inscription__formation: formationId, date_seance: dateSeance, page_size: 200 }),
    ])
      .then(([ins, pres]) => {
        const liste = ins.data || []
        setInscrits(liste)
        const map = {}
        ;(pres.data.results || []).forEach(p => { map[p.inscription.id] = p })
        setPresencesMap(map)
        setSaisie(prev => {
          const next = { ...prev }
          liste.forEach(item => {
            const pid = item.participant.id
            if (pid in next) return
            const presExistante = pres.data.results?.find(p => p.inscription.participant.id === pid)
            next[pid] = presExistante
              ? { present: presExistante.present, observation: presExistante.observation || '' }
              : { present: true, observation: '' }
          })
          return next
        })
      })
      .catch(e => setErreur(messageErreur(e)))
      .finally(() => setLoading(false))
  }, [formationId, dateSeance])

  const majSaisie = (participantId, champ, valeur) => {
    setSaisie(prev => ({
      ...prev,
      [participantId]: { ...prev[participantId], [champ]: valeur },
    }))
  }

  const enregistrer = async () => {
    setSaving(true)
    setErreur('')
    setSucces('')
    try {
      const resultats = await Promise.all(inscrits.map(async item => {
        const pid = item.participant.id
        const s = saisie[pid]
        if (!s) return null
        const existante = presencesMap[item.inscription_id]
        try {
          const response = existante
            ? await modifierPresence(existante.id, { present: s.present, observation: s.observation })
            : await creerPresence({
                inscription_id: item.inscription_id,
                date_seance: dateSeance,
                present: s.present,
                observation: s.observation,
              })
          return { response }
        } catch (error) {
          return { error }
        }
      }))
      setPresencesMap(prev => {
        const next = { ...prev }
        resultats.forEach(resultat => {
          const presence = resultat?.response?.data
          if (presence?.inscription?.id) next[presence.inscription.id] = presence
        })
        return next
      })
      const echec = resultats.find(resultat => resultat?.error)
      if (echec) throw echec.error
      setSucces(texte('message.presencesEnregistrees'))
      chargerHistorique()
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setSaving(false)
    }
  }

  const totalPagesHist = Math.ceil((historique.count || 0) / 10)

  return (
    <div>
      <PageHeader titleKey="page.presences.titre" subtitleKey="page.presences.sousTitre" />
      {erreur && <Alert type="danger" message={erreur} onClose={() => setErreur('')} />}
      {succes && <Alert type="success" message={succes} onClose={() => setSucces('')} />}

      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-md-5">
              <label className="form-label"><Bilingue cle="champ.formation" inline /></label>
              <select className="form-select" value={formationId} onChange={e => setFormationId(e.target.value)}>
                <option value="">— {texte('champ.formation')} —</option>
                {formations.map(f => (
                  <option key={f.id} value={f.id}>{f.titre}</option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label"><Bilingue cle="champ.dateSeance" inline /></label>
              <input type="date" className="form-control" value={dateSeance} onChange={e => setDateSeance(e.target.value)} />
            </div>
            <div className="col-md-4">
              <button className="btn btn-primary w-100" disabled={!formationId || !dateSeance || saving || inscrits.length === 0} onClick={enregistrer}>
                {saving ? texte('form.enregistrement') : texte('common.enregistrer')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {formationId && dateSeance && (
        <div className="card shadow-sm mb-4">
          <div className="card-header"><strong>{texte('champ.dateSeance')} : {formatDate(dateSeance)}</strong> — {inscrits.length} {texte('nav.participants')}</div>
          {loading ? <Loader /> : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr><th>{texte('champ.participant')}</th><th>{texte('champ.present')}</th><th>{texte('champ.observation')}</th></tr>
                </thead>
                <tbody>
                  {inscrits.length === 0 && (
                    <tr><td colSpan="3" className="text-center text-muted py-3"><Bilingue cle="vide.aucunInscritActif" className="bilingue-inline" /></td></tr>
                  )}
                  {inscrits.map(item => {
                    const pid = item.participant.id
                    const s = saisie[pid] || { present: true, observation: '' }
                    return (
                      <tr key={item.inscription_id}>
                        <td>{item.participant.prenom} {item.participant.nom}</td>
                        <td>
                          <div className="form-check form-check-inline">
                            <input className="form-check-input" type="radio" name={`p-${pid}`}
                              checked={s.present === true} onChange={() => majSaisie(pid, 'present', true)} />
                            <label className="form-check-label text-success">{texte('champ.present')}</label>
                          </div>
                          <div className="form-check form-check-inline">
                            <input className="form-check-input" type="radio" name={`p-${pid}`}
                              checked={s.present === false} onChange={() => majSaisie(pid, 'present', false)} />
                            <label className="form-check-label text-danger">{texte('champ.absent')}</label>
                          </div>
                        </td>
                        <td>
                          <input className="form-control form-control-sm" value={s.observation}
                            onChange={e => majSaisie(pid, 'observation', e.target.value)} placeholder={texte('champ.observation')} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="card shadow-sm">
        <div className="card-header d-flex justify-content-between align-items-center">
          <strong><Bilingue cle="nav.presences" className="bilingue-inline" /></strong>
          <select className="form-select form-select-sm" style={{ width: 'auto' }}
            value={filtreHistFormation} onChange={e => { setFiltreHistFormation(e.target.value); setPageHist(1) }} aria-label={texte('champ.formation')}>
            <option value="">{texte('common.toutesFormations')}</option>
            {formations.map(f => <option key={f.id} value={f.id}>{f.titre}</option>)}
          </select>
        </div>
        <div className="table-responsive">
          <table className="table table-sm table-hover mb-0">
            <thead>
              <tr><th>{texte('champ.dateSeance')}</th><th>{texte('champ.participant')}</th><th>{texte('champ.formation')}</th><th>{texte('champ.statut')}</th><th>{texte('champ.tauxPresence')}</th></tr>
            </thead>
            <tbody>
              {historique.results.length === 0 && (
                <tr><td colSpan="5" className="text-center text-muted py-3"><Bilingue cle="vide.aucunePresence" className="bilingue-inline" /></td></tr>
              )}
              {historique.results.map(p => {
                const taux = p.taux_presence ?? 0
                const classe = taux >= 80 ? 'bg-success' : taux >= 50 ? 'bg-warning text-dark' : 'bg-danger'
                return (
                  <tr key={p.id}>
                    <td>{formatDate(p.date_seance)}</td>
                    <td>{p.inscription?.participant ? `${p.inscription.participant.prenom} ${p.inscription.participant.nom}` : '—'}</td>
                    <td>{p.inscription?.formation?.titre || '—'}</td>
                    <td>{p.present ? <span className="badge bg-success">{texte('champ.present')}</span> : <span className="badge bg-danger">{texte('champ.absent')}</span>}</td>
                    <td><span className={`badge ${classe}`}>{p.taux_presence ?? 0} %</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="card-footer">
          <Pagination page={pageHist} totalPages={totalPagesHist} onPage={setPageHist} />
        </div>
      </div>
    </div>
  )
}
