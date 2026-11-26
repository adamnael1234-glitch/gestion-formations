import { useEffect, useState, useCallback } from 'react'
import { Modal, Button } from 'react-bootstrap'
import {
  listerParticipants, creerParticipant, modifierParticipant,
  supprimerParticipant, tauxPresenceParticipant,
  importerParticipants, exporterParticipants,
} from '../api/participantService'
import { useDebounce } from '../hooks/useDebounce'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import ConfirmModal from '../components/ConfirmModal'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import PageHeader from '../components/PageHeader'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { messageErreur, extraireErreurs } from '../api/axios'

const vide = { nom: '', prenom: '', email: '', telephone: '', organisme: '' }
const champs = [
  { cle: 'champ.nom', nom: 'nom' },
  { cle: 'champ.prenom', nom: 'prenom' },
  { cle: 'champ.email', nom: 'email' },
  { cle: 'champ.telephone', nom: 'telephone' },
  { cle: 'champ.organisme', nom: 'organisme' },
]

export default function ParticipantList() {
  const [data, setData] = useState({ results: [], count: 0 })
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(false)
  const [edition, setEdition] = useState(null)
  const [form, setForm] = useState(vide)
  const [erreurs, setErreurs] = useState({})
  const [aSupprimer, setASupprimer] = useState(null)
  const [taux, setTaux] = useState(null)
  const debouncedSearch = useDebounce(search)

  const charger = useCallback(() => {
    setLoading(true)
    const params = { page }
    if (debouncedSearch) params.search = debouncedSearch
    listerParticipants(params)
      .then(r => setData(r.data))
      .catch(e => setErreur(messageErreur(e)))
      .finally(() => setLoading(false))
  }, [page, debouncedSearch])

  useEffect(() => { charger() }, [charger])
  useEffect(() => { setPage(1) }, [debouncedSearch])

  const totalPages = Math.ceil((data.count || 0) / 10)

  const ouvrirModal = (p = null) => {
    setEdition(p)
    setForm(p ? { nom: p.nom, prenom: p.prenom, email: p.email, telephone: p.telephone, organisme: p.organisme } : vide)
    setErreurs({})
    setModal(true)
  }

  const sauvegarder = async () => {
    try {
      if (edition) await modifierParticipant(edition.id, form)
      else await creerParticipant(form)
      setModal(false)
      setSucces(texte(edition ? 'message.participantModifie' : 'message.participantAjoute'))
      charger()
    } catch (e) {
      const errs = extraireErreurs(e)
      setErreurs(errs.detail ? { detail: errs.detail } : errs)
    }
  }

  const supprimer = async () => {
    try {
      await supprimerParticipant(aSupprimer.id)
      setSucces(texte('message.participantSupprime'))
      setASupprimer(null)
      charger()
    } catch (e) {
      const detail = e.response?.data?.detail
      setErreur(detail === 'participant_non_supprimable'
        ? texte('participant.nonSupprimable')
        : messageErreur(e))
      setASupprimer(null)
    }
  }

  const exporter = async () => {
    try {
      const r = await exporterParticipants()
      const url = URL.createObjectURL(r.data)
      const a = document.createElement('a')
      a.href = url
      a.download = 'participants.xlsx'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  const importer = async (e) => {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    try {
      const r = await importerParticipants(fichier)
      const d = r.data
      setSucces(`${d.crees} ${texte('import.resume')} · ${d.doublons} ${texte('import.doublons')} · ${d.erreurs.length} ${texte('import.erreurs')}`)
      charger()
    } catch (err) {
      const erreursFichier = err.response?.data?.erreurs
      setErreur(erreursFichier?.length ? erreursFichier.join(' · ') : messageErreur(err))
    }
  }

  const voirTaux = async (p) => {
    try {
      const r = await tauxPresenceParticipant(p.id)
      setTaux(r.data)
    } catch (e) {
      setErreur(messageErreur(e))
    }
  }

  return (
    <div>
      <PageHeader
        titleKey="page.participants.titre"
        subtitleKey="page.participants.sousTitre"
        actions={(
          <div className="d-flex gap-2">
            <button className="btn btn-outline-primary" onClick={exporter}>{texte('participant.exporter')}</button>
            <button className="btn btn-outline-secondary" onClick={() => document.getElementById('csv-import').click()}>{texte('participant.importer')}</button>
            <input id="csv-import" type="file" accept=".csv" className="d-none" onChange={importer} />
            <button className="btn btn-primary" onClick={() => ouvrirModal()}>+ {texte('common.ajouter')}</button>
          </div>
        )}
      />

      {erreur && <Alert type="danger" message={erreur} onClose={() => setErreur('')} />}
      {succes && <Alert type="success" message={succes} onClose={() => setSucces('')} />}

      <SearchBar value={search} onChange={setSearch} placeholder={`${texte('common.rechercher')} — ${texte('page.participants.titre')}…`} className="mb-2" />
      {loading ? <Loader /> : (
        <>
          <div className="table-responsive">
            <table className="table table-hover">
              <thead>
                <tr><th>{texte('champ.nom')}</th><th>{texte('champ.email')}</th><th>{texte('champ.telephone')}</th><th>{texte('champ.organisme')}</th><th>{texte('champ.tauxPresence')}</th><th>{texte('common.actions')}</th></tr>
              </thead>
              <tbody>
                {data.results.length === 0 && (
                  <tr><td colSpan="6" className="text-center text-muted py-4"><Bilingue cle="vide.aucunParticipant" className="bilingue-inline" /></td></tr>
                )}
                {data.results.map(p => (
                  <tr key={p.id}>
                    <td>{p.prenom} {p.nom}</td>
                    <td>{p.email}</td>
                    <td>{p.telephone || '—'}</td>
                    <td>{p.organisme || '—'}</td>
                    <td>
                      <span className={`badge ${p.taux_presence >= 80 ? 'bg-success' : p.taux_presence >= 50 ? 'bg-warning text-dark' : 'bg-danger'}`}>
                        {p.taux_presence} %
                      </span>
                    </td>
                    <td className="text-nowrap">
                      <button className="btn btn-sm btn-outline-info me-1" onClick={() => voirTaux(p)}>{texte('champ.tauxPresence')}</button>
                      <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => ouvrirModal(p)}>{texte('common.modifier')}</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => setASupprimer(p)} disabled={p.nb_inscriptions > 0} title={p.nb_inscriptions > 0 ? texte('participant.nonSupprimable') : ''}>{texte('common.supprimer')}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </>
      )}

      <Modal show={modal} onHide={() => setModal(false)}>
        <Modal.Header closeButton><Modal.Title><Bilingue cle={edition ? 'form.participant.modifier' : 'form.participant.nouveau'} className="bilingue-inline" /></Modal.Title></Modal.Header>
        <Modal.Body>
          {erreurs.detail && <Alert type="danger" message={erreurs.detail} />}
          <div className="row g-2">
            {champs.map(champ => (
              <div className="col-md-6" key={champ.nom}>
                <label className="form-label"><Bilingue cle={champ.cle} inline />{champ.nom === 'email' ? ' *' : ''}</label>
                <input
                  className="form-control"
                  type={champ.nom === 'email' ? 'email' : 'text'}
                  required={champ.nom === 'email'}
                  pattern={champ.nom === 'telephone' ? '^(\\+212|0)[5-7]\\d{8}$' : undefined}
                  title={champ.nom === 'telephone' ? 'Ex: 0612345678 ou +212612345678' : undefined}
                  value={form[champ.nom]}
                  onChange={e => setForm({ ...form, [champ.nom]: e.target.value })}
                />
                {erreurs[champ.nom] && <div className="text-danger small">{erreurs[champ.nom].join(' ')}</div>}
              </div>
            ))}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setModal(false)}>{texte('common.annuler')}</Button>
          <Button variant="primary" onClick={sauvegarder}>{texte('common.enregistrer')}</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={!!taux} onHide={() => setTaux(null)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title><Bilingue cle="champ.tauxPresence" className="bilingue-inline" /> — {taux?.participant}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="fs-4 fw-bold text-primary">{taux?.taux_global} %</p>
          <p className="text-muted">{taux?.total_presences} {texte('statut.active')} / {taux?.total_enregistrements}</p>
          <table className="table table-sm">
            <thead><tr><th>{texte('champ.formation')}</th><th>{texte('nav.nouvelleInscription')}</th><th>{texte('champ.periode')}</th><th>{texte('statut.active')}</th><th>{texte('champ.tauxPresence')}</th></tr></thead>
            <tbody>
              {Object.values(taux?.par_formation || {}).map(f => (
                <tr key={f.formation_id}>
                  <td>{f.formation_titre}</td>
                  <td><span className="badge bg-secondary">{f.statut_inscription}</span></td>
                  <td>{f.total_seances}</td>
                  <td>{f.presences}</td>
                  <td>{f.taux} %</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Modal.Body>
      </Modal>

      <ConfirmModal
        show={!!aSupprimer}
        onHide={() => setASupprimer(null)}
        onConfirm={supprimer}
        titre={texte('common.supprimer')}
        message={aSupprimer && `Supprimer le participant ${aSupprimer.prenom} ${aSupprimer.nom} ?`}
      />
    </div>
  )
}
