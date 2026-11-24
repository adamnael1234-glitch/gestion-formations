import { useEffect, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { listerFormations } from '../api/formationService'
import { listerPresences, creerPresence, modifierPresence } from '../api/presenceService'
import { participantsFormation } from '../api/formationService'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import PageHeader from '../components/PageHeader'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { formatDate } from '../utils/format'
import { getFormationStats } from '../utils/balance'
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
  const [filtreSearch, setFiltreSearch] = useState('')
  const [filtreStatut, setFiltreStatut] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editFormData, setEditFormData] = useState({ present: true, observation: '' })
  const [savingInline, setSavingInline] = useState(false)

  const formationStats = getFormationStats(formations)
  const formationStatsById = new Map(formationStats.map(f => [String(f.id), f]))
  const formationsPourSelect = [...formationStats].sort((a, b) =>
    Number(a.inscrits === 0) - Number(b.inscrits === 0)
    || a.titre.localeCompare(b.titre)
  )
  const formationsVides = formationStats.filter(f => f.inscrits === 0)
  const formationSelectionStats = formationStatsById.get(String(formationId))
  const formationVide = Boolean(formationId)
    && (!formationSelectionStats || formationSelectionStats.inscrits === 0)

  useEffect(() => {
    listerFormations({ page_size: 200, ordering: '-date_debut' })
      .then(r => setFormations(r.data.results || []))
      .catch(e => setErreur(messageErreur(e)))
  }, [])

  const chargerHistorique = useCallback(() => {
    const params = { page: pageHist, ordering: '-date_seance' }
    if (filtreHistFormation) params['inscription__formation'] = filtreHistFormation
    if (filtreSearch) params['search'] = filtreSearch
    if (filtreStatut) params['present'] = filtreStatut
    listerPresences(params)
      .then(r => setHistorique(r.data))
      .catch(e => setErreur(messageErreur(e)))
  }, [pageHist, filtreHistFormation, filtreSearch, filtreStatut])

  useEffect(() => { chargerHistorique() }, [chargerHistorique])

  useEffect(() => {
    if (!formationId || !dateSeance) {
      setInscrits([])
      setPresencesMap({})
      return
    }
    setLoading(true)
    Promise.all([
      participantsFormation(formationId).catch(e => {
        setErreur(messageErreur(e))
        return { data: [] }
      }),
      listerPresences({ inscription__formation: formationId, date_seance: dateSeance, page_size: 200 })
        .catch(() => ({ data: { results: [] } })),
    ])
      .then(([ins, pres]) => {
        const liste = ins.data || []
        const presencesJour = pres.data?.results || []
        setInscrits(liste)
        const map = {}
        presencesJour.forEach(p => { map[p.inscription.id] = p })
        setPresencesMap(map)
        // (Re)initialise la saisie : pré-remplit depuis les présences existantes
        const next = {}
        liste.forEach(item => {
          const pid = item.participant.id
          const presExistante = presencesJour.find(p => p.inscription.participant.id === pid)
          next[pid] = presExistante
            ? { present: presExistante.present, observation: presExistante.observation || '' }
            : { present: true, observation: '' }
        })
        setSaisie(next)
      })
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

  const sauvegarderInline = async id => {
    setSavingInline(true)
    setErreur('')
    setSucces('')
    try {
      await modifierPresence(id, {
        present: editFormData.present,
        observation: editFormData.observation,
      })
      setSucces(texte('message.presencesEnregistrees'))
      setEditingId(null)
      chargerHistorique()
    } catch (e) {
      setErreur(messageErreur(e))
    } finally {
      setSavingInline(false)
    }
  }

  const totalPagesHist = Math.ceil((historique.count || 0) / 10)

  const formationSelectionnee = formations.find(f => String(f.id) === String(formationId))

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
              <select className="form-select" value={formationId} onChange={e => { setFormationId(e.target.value); setDateSeance('') }}>
                <option value="">— {texte('champ.formation')} —</option>
                {formationsPourSelect.map(f => (
                  <option key={f.id} value={f.id} disabled={f.inscrits === 0}>
                    {f.inscrits === 0
                      ? `${f.titre} (0 inscrit / لا مسجلين)`
                      : `${f.titre} (${f.inscrits})`}
                  </option>
                ))}
              </select>
              {formationsVides.length > 0 && (
                <div className="form-text d-flex flex-wrap align-items-center gap-2">
                  <span>
                    {formationsVides.length} {formationsVides.length === 1 ? 'formation' : 'formations'} sans participants
                  </span>
                  <span className="arabe" dir="rtl" lang="ar">{formationsVides.length} تكوينات بدون مشاركين</span>
                  <Link to="/inscriptions/nouvelle"><Bilingue cle="nav.nouvelleInscription" inline /></Link>
                </div>
              )}
            </div>
            <div className="col-md-3">
              <label className="form-label"><Bilingue cle="champ.dateSeance" inline /></label>
              <input
                type="date"
                className="form-control"
                min={formationSelectionnee?.date_debut || undefined}
                max={formationSelectionnee?.date_fin || undefined}
                value={dateSeance}
                onChange={e => setDateSeance(e.target.value)}
              />
              {formationSelectionnee && (
                <div className="form-text">
                  Période : {formatDate(formationSelectionnee.date_debut)} → {formatDate(formationSelectionnee.date_fin)}
                </div>
              )}
            </div>
            <div className="col-md-4">
              <button className="btn btn-primary w-100" disabled={!formationId || !dateSeance || saving || inscrits.length === 0} onClick={enregistrer}>
                {saving ? texte('form.enregistrement') : texte('common.enregistrer')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {formationId && !dateSeance && !formationVide && (
        <div className="alert alert-info">
          Veuillez sélectionner une <strong>date de séance</strong> pour afficher les participants.
        </div>
      )}

      {formationVide && (
        <div className="alert alert-warning d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-4">
          <span>
            <Bilingue cle="balance.formationVide" />
          </span>
          <Link to="/inscriptions/nouvelle" className="btn btn-primary btn-sm flex-shrink-0">
            <Bilingue cle="balance.inscrireParticipants" inline />
          </Link>
        </div>
      )}

      {!formationId && (
        <div className="alert alert-secondary">
          Sélectionnez une <strong>formation</strong> et une <strong>date de séance</strong> ci-dessus pour saisir les présences.
        </div>
      )}

      {formationId && dateSeance && !formationVide && (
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
                          <div className="d-flex gap-3">
                            <div className="form-check">
                              <input className="form-check-input" type="radio" name={`p-${pid}`}
                                id={`p-${pid}-present`}
                                checked={s.present === true} onChange={() => majSaisie(pid, 'present', true)} />
                              <label className="form-check-label text-success" htmlFor={`p-${pid}-present`}>{texte('champ.present')}</label>
                            </div>
                            <div className="form-check">
                              <input className="form-check-input" type="radio" name={`p-${pid}`}
                                id={`p-${pid}-absent`}
                                checked={s.present === false} onChange={() => majSaisie(pid, 'present', false)} />
                              <label className="form-check-label text-danger" htmlFor={`p-${pid}-absent`}>{texte('champ.absent')}</label>
                            </div>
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
        <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
          <strong><Bilingue cle="nav.presences" className="bilingue-inline" /></strong>
          <div className="d-flex gap-2 flex-wrap align-items-center">
            <SearchBar
              value={filtreSearch}
              onChange={v => { setEditingId(null); setFiltreSearch(v); setPageHist(1) }}
              placeholder={texte('champ.rechercher')}
              className="mb-0"
            />
            <select className="form-select form-select-sm" style={{ width: 'auto' }}
              value={filtreStatut} onChange={e => { setEditingId(null); setFiltreStatut(e.target.value); setPageHist(1) }} aria-label={texte('champ.statut')}>
              <option value="">{texte('common.tousStatuts')}</option>
              <option value="true">{texte('champ.present')}</option>
              <option value="false">{texte('champ.absent')}</option>
            </select>
            <select className="form-select form-select-sm" style={{ width: 'auto' }}
              value={filtreHistFormation} onChange={e => { setEditingId(null); setFiltreHistFormation(e.target.value); setPageHist(1) }} aria-label={texte('champ.formation')}>
              <option value="">{texte('common.toutesFormations')}</option>
              {formationsPourSelect.map(f => (
                <option key={f.id} value={f.id} disabled={f.inscrits === 0}>
                  {f.inscrits === 0
                    ? `${f.titre} (0 inscrit / لا مسجلين)`
                    : `${f.titre} (${f.inscrits})`}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="table-responsive">
          <table className="table table-sm table-hover mb-0">
            <thead>
              <tr><th>{texte('champ.dateSeance')}</th><th>{texte('champ.participant')}</th><th>{texte('champ.formation')}</th><th>{texte('champ.statut')}</th><th>{texte('champ.observation')}</th><th>{texte('champ.tauxPresence')}</th><th>{texte('common.actions')}</th></tr>
            </thead>
            <tbody>
              {historique.results.length === 0 && (
                <tr><td colSpan="7" className="text-center text-muted py-3"><Bilingue cle="vide.aucunePresence" className="bilingue-inline" /></td></tr>
              )}
              {historique.results.map(p => {
                const taux = p.taux_presence ?? 0
                const classe = taux >= 80 ? 'bg-success' : taux >= 50 ? 'bg-warning text-dark' : 'bg-danger'
                return (
                  <tr key={p.id}>
                    <td>{formatDate(p.date_seance)}</td>
                    <td>{p.inscription?.participant ? `${p.inscription.participant.prenom} ${p.inscription.participant.nom}` : '—'}</td>
                    <td>{p.inscription?.formation?.titre || '—'}</td>
                    <td>
                      {editingId === p.id ? (
                        <div className="d-flex gap-2">
                          <div className="form-check">
                            <input
                              className="form-check-input"
                              type="radio"
                              name={`presence-${p.id}`}
                              checked={editFormData.present === true}
                              onChange={() => setEditFormData(prev => ({ ...prev, present: true }))}
                            />
                            <label className="form-check-label text-success">{texte('champ.present')}</label>
                          </div>
                          <div className="form-check">
                            <input
                              className="form-check-input"
                              type="radio"
                              name={`presence-${p.id}`}
                              checked={editFormData.present === false}
                              onChange={() => setEditFormData(prev => ({ ...prev, present: false }))}
                            />
                            <label className="form-check-label text-danger">{texte('champ.absent')}</label>
                          </div>
                        </div>
                      ) : (
                        p.present
                          ? <span className="badge bg-success">{texte('champ.present')}</span>
                          : <span className="badge bg-danger">{texte('champ.absent')}</span>
                      )}
                    </td>
                    <td>
                      {editingId === p.id ? (
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={editFormData.observation}
                          onChange={e => setEditFormData(prev => ({ ...prev, observation: e.target.value }))}
                        />
                      ) : (
                        p.observation || '—'
                      )}
                    </td>
                    <td><span className={`badge ${classe}`}>{p.taux_presence ?? 0} %</span></td>
                    <td>
                      {editingId === p.id ? (
                        <div className="d-flex gap-1">
                          <button
                            type="button"
                            className="btn btn-sm btn-success"
                            disabled={savingInline}
                            onClick={() => sauvegarderInline(p.id)}
                          >
                            {savingInline ? texte('form.enregistrement') : texte('common.enregistrer')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            disabled={savingInline}
                            onClick={() => setEditingId(null)}
                          >
                            {texte('common.annuler')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => {
                            setEditingId(p.id)
                            setEditFormData({ present: p.present, observation: p.observation || '' })
                          }}
                        >
                          {texte('common.modifier')}
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="card-footer">
          <Pagination
            page={pageHist}
            totalPages={totalPagesHist}
            onPage={page => { setEditingId(null); setPageHist(page) }}
          />
        </div>
      </div>
    </div>
  )
}
