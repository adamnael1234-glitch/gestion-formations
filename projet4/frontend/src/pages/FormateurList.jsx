import { useEffect, useState, useCallback } from 'react'
import { Modal, Button } from 'react-bootstrap'
import {
  listerFormateurs, creerFormateur, modifierFormateur,
  supprimerFormateur, formationsFormateur,
} from '../api/formateurService'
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
import { exporterEntite } from '../api/exportService'

const vide = { nom: '', prenom: '', email: '', telephone: '', specialite: '' }
const champs = [
  { cle: 'champ.nom', nom: 'nom' },
  { cle: 'champ.prenom', nom: 'prenom' },
  { cle: 'champ.email', nom: 'email' },
  { cle: 'champ.telephone', nom: 'telephone' },
  { cle: 'champ.specialite', nom: 'specialite' },
]

export default function FormateurList() {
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
  const [formationsVoir, setFormationsVoir] = useState(null)
  const debouncedSearch = useDebounce(search)

  const charger = useCallback(() => {
    setLoading(true)
    const params = { page }
    if (debouncedSearch) params.search = debouncedSearch
    listerFormateurs(params)
      .then(r => setData(r.data))
      .catch(e => setErreur(messageErreur(e)))
      .finally(() => setLoading(false))
  }, [page, debouncedSearch])

  useEffect(() => { charger() }, [charger])
  useEffect(() => { setPage(1) }, [debouncedSearch])

  const totalPages = Math.ceil((data.count || 0) / 10)

  const ouvrirModal = (f = null) => {
    setEdition(f)
    setForm(f ? { nom: f.nom, prenom: f.prenom, email: f.email, telephone: f.telephone, specialite: f.specialite } : vide)
    setErreurs({})
    setModal(true)
  }

  const sauvegarder = async () => {
    try {
      if (edition) await modifierFormateur(edition.id, form)
      else await creerFormateur(form)
      setModal(false)
      setSucces(texte(edition ? 'message.formateurModifie' : 'message.formateurAjoute'))
      charger()
    } catch (e) {
      const errs = extraireErreurs(e)
      setErreurs(errs.detail ? { detail: errs.detail } : errs)
    }
  }

  const supprimer = async () => {
    try {
      await supprimerFormateur(aSupprimer.id)
      setSucces(texte('message.formateurSupprime'))
      setASupprimer(null)
      charger()
    } catch (e) {
      setErreur(messageErreur(e))
      setASupprimer(null)
    }
  }

  const voirFormations = async (f) => {
    const r = await formationsFormateur(f.id)
    setFormationsVoir({ formateur: f, formations: r.data })
  }

  return (
    <div>
      <PageHeader
        titleKey="page.formateurs.titre"
        subtitleKey="page.formateurs.sousTitre"
        actions={(
          <div className="d-flex gap-2">
            <button className="btn btn-outline-primary" onClick={() => exporterEntite('formateurs').catch(e => setErreur(messageErreur(e)))}>{texte('participant.exporter')}</button>
            <button className="btn btn-primary" onClick={() => ouvrirModal()}>+ {texte('common.ajouter')}</button>
          </div>
        )}
      />

      {erreur && <Alert type="danger" message={erreur} onClose={() => setErreur('')} />}
      {succes && <Alert type="success" message={succes} onClose={() => setSucces('')} />}

      <SearchBar value={search} onChange={setSearch} placeholder={`${texte('common.rechercher')} — ${texte('page.formateurs.titre')}…`} className="mb-3" />

      {loading ? <Loader /> : (
        <>
          <div className="table-responsive">
            <table className="table table-hover">
              <thead>
                <tr>
                  <th>{texte('champ.nom')}</th><th>{texte('champ.email')}</th><th>{texte('champ.telephone')}</th><th>{texte('champ.specialite')}</th><th>{texte('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {data.results.length === 0 && (
                  <tr><td colSpan="5" className="text-center text-muted py-4"><Bilingue cle="vide.aucunFormateur" className="bilingue-inline" /></td></tr>
                )}
                {data.results.map(f => (
                  <tr key={f.id}>
                    <td>{f.prenom} {f.nom}</td>
                    <td>{f.email}</td>
                    <td>{f.telephone || '—'}</td>
                    <td>{f.specialite || '—'}</td>
                    <td className="text-nowrap">
                      <button className="btn btn-sm btn-outline-info me-1" onClick={() => voirFormations(f)}>{texte('nav.formations')}</button>
                      <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => ouvrirModal(f)}>{texte('common.modifier')}</button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => setASupprimer(f)}>{texte('common.supprimer')}</button>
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
        <Modal.Header closeButton><Modal.Title><Bilingue cle={edition ? 'form.formateur.modifier' : 'form.formateur.nouveau'} className="bilingue-inline" /></Modal.Title></Modal.Header>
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

      <Modal show={!!formationsVoir} onHide={() => setFormationsVoir(null)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>{texte('nav.formations')} — {formationsVoir?.formateur?.prenom} {formationsVoir?.formateur?.nom}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {formationsVoir?.formations?.length === 0 && <p className="text-muted"><Bilingue cle="vide.aucuneFormationAssignee" className="bilingue-inline" /></p>}
          <ul className="list-group">
            {formationsVoir?.formations?.map(f => (
              <li key={f.id} className="list-group-item d-flex justify-content-between align-items-center">
                <span>{f.titre}</span>
                <StatusBadgeLite statut={f.statut} />
              </li>
            ))}
          </ul>
        </Modal.Body>
      </Modal>

      <ConfirmModal
        show={!!aSupprimer}
        onHide={() => setASupprimer(null)}
        onConfirm={supprimer}
        titre={texte('common.supprimer')}
        message={aSupprimer && `Supprimer le formateur ${aSupprimer.prenom} ${aSupprimer.nom} ?`}
      />
    </div>
  )
}

function StatusBadgeLite({ statut }) {
  return <span className="badge bg-secondary">{texte(`statut.${statut}`)}</span>
}
