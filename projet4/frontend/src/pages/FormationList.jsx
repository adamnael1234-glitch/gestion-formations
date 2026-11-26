import { useEffect, useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Modal, Button } from 'react-bootstrap'
import { listerFormations, supprimerFormation, modifierFormation, detailFormation } from '../api/formationService'
import { useDebounce } from '../hooks/useDebounce'
import Loader from '../components/Loader'
import Alert from '../components/Alert'
import ConfirmModal from '../components/ConfirmModal'
import Pagination from '../components/Pagination'
import SearchBar from '../components/SearchBar'
import StatusBadge from '../components/StatusBadge'
import PageHeader from '../components/PageHeader'
import Bilingue from '../components/Bilingue'
import { texte } from '../i18n/textes'
import { formatDate } from '../utils/format'
import { messageErreur } from '../api/axios'
import { exporterEntite } from '../api/exportService'
import FormationSubjectLabel from '../components/FormationSubjectLabel'

export default function FormationList() {
  const [data, setData] = useState({ results: [], count: 0 })
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const [succes, setSucces] = useState('')
  const [search, setSearch] = useState('')
  const [statut, setStatut] = useState('')
  const [page, setPage] = useState(1)
  const [aSupprimer, setASupprimer] = useState(null)
  const [aAnnuler, setAAnnuler] = useState(null)
  const [actionEnCours, setActionEnCours] = useState(false)
  const [compris, setCompris] = useState(false)
  const navigate = useNavigate()
  const debouncedSearch = useDebounce(search)

  const charger = useCallback(() => {
    setLoading(true)
    const params = { page, ordering: '-date_debut' }
    if (debouncedSearch) params.search = debouncedSearch
    if (statut) params.statut = statut
    listerFormations(params)
      .then(res => setData(res.data))
      .catch(e => setErreur(messageErreur(e)))
      .finally(() => setLoading(false))
  }, [page, debouncedSearch, statut])

  useEffect(() => { charger() }, [charger])
  useEffect(() => { setPage(1) }, [debouncedSearch, statut])

  const totalPages = Math.ceil((data.count || 0) / 10)

  const nbDonnees = f => (f?.nb_inscriptions || 0) + (f?.nb_presences || 0)

  const ouvrirSuppression = f => {
    setErreur('')
    setASupprimer(f)
    setCompris(false)
  }

  const confirmerSuppression = async () => {
    const f = aSupprimer
    if (!f) return
    setActionEnCours(true)
    setErreur('')
    try {
      await supprimerFormation(f.id, nbDonnees(f) > 0)
      setSucces(texte('message.formationSupprimee'))
      setASupprimer(null)
      charger()
    } catch (e) {
      setErreur(messageErreur(e))
      setASupprimer(null)
    } finally {
      setActionEnCours(false)
    }
  }

  const confirmerAnnulation = async () => {
    const f = aAnnuler
    if (!f) return
    setActionEnCours(true)
    setErreur('')
    try {
      const { data } = await detailFormation(f.id)
      await modifierFormation(f.id, {
        titre: data.titre,
        description: data.description,
        duree: data.duree,
        date_debut: data.date_debut,
        date_fin: data.date_fin,
        capacite: data.capacite,
        statut: 'annulee',
      })
      setSucces(texte('message.formationAnnulee'))
      setAAnnuler(null)
      charger()
    } catch (e) {
      setErreur(messageErreur(e))
      setAAnnuler(null)
    } finally {
      setActionEnCours(false)
    }
  }

  return (
    <div className="formation-list-page">
      <PageHeader
        titleKey="page.formations.titre"
        subtitleKey="page.formations.sousTitre"
        actions={(
          <div className="d-flex gap-2">
            <button className="btn btn-outline-primary" onClick={() => exporterEntite('formations').catch(e => setErreur(messageErreur(e)))}>{texte('participant.exporter')}</button>
            <Link to="/formations/nouvelle" className="btn btn-primary">+ {texte('nav.nouvelleFormation')}</Link>
          </div>
        )}
      />

      {erreur && <Alert type="danger" message={erreur} onClose={() => setErreur('')} />}
      {succes && <Alert type="success" message={succes} onClose={() => setSucces('')} />}

      <div className="row g-2 mb-3">
        <div className="col-md-6">
          <SearchBar value={search} onChange={setSearch} placeholder={`${texte('common.rechercher')} — ${texte('champ.titre')}…`} />
        </div>
        <div className="col-md-3">
          <select className="form-select" value={statut} onChange={e => setStatut(e.target.value)} aria-label={texte('champ.statut')}>
            <option value="">{texte('common.tousStatuts')}</option>
            {['planifiee', 'en_cours', 'terminee', 'annulee'].map(s => (
              <option key={s} value={s}>{texte(`statut.${s}`)}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? <Loader /> : (
        <>
          <div className="table-responsive">
            <table className="table table-hover">
              <thead>
                <tr>
                  <th>{texte('champ.titre')}</th><th>{texte('champ.dateDebut')}</th><th>{texte('champ.dateFin')}</th><th>{texte('champ.dureeHeures')}</th>
                  <th>{texte('champ.capacite')}</th><th>{texte('champ.places')}</th><th>{texte('champ.statut')}</th><th>{texte('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {data.results.length === 0 && (
                  <tr><td colSpan="8" className="text-center text-muted py-4"><Bilingue cle="vide.aucuneFormation" className="bilingue-inline" /></td></tr>
                )}
                {data.results.map(f => {
                  const pct = Math.min(100, (f.nb_inscrits_actifs / f.capacite) * 100)
                  return (
                    <tr key={f.id}>
                      <td>
                        <Link to={`/formations/${f.id}`} className="text-decoration-none fw-semibold">
                          <FormationSubjectLabel id={f.id} titre={f.titre} />
                        </Link>
                        {f.formateurs?.length > 0 && (
                          <div className="text-muted small">
                            {f.formateurs.map(fo => `${fo.prenom} ${fo.nom}`).join(', ')}
                          </div>
                        )}
                      </td>
                      <td>{formatDate(f.date_debut)}</td>
                      <td>{formatDate(f.date_fin)}</td>
                      <td>{f.duree} h</td>
                      <td>{f.capacite}</td>
                      <td style={{ minWidth: 110 }}>
                        <div className="d-flex align-items-center gap-2">
                          <div className="progress flex-grow-1" style={{ height: 8 }}>
                            <div className={`progress-bar ${pct >= 100 ? 'bg-danger' : 'bg-success'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <small>{f.nb_inscrits_actifs}/{f.capacite}</small>
                        </div>
                      </td>
                      <td><StatusBadge type="formation" statut={f.statut} /></td>
                      <td className="text-nowrap">
                        <Link to={`/formations/${f.id}`} className="btn btn-sm btn-outline-primary me-1">{texte('common.detail')}</Link>
                        <Link to={`/formations/${f.id}/modifier`} className="btn btn-sm btn-outline-secondary me-1">{texte('common.modifier')}</Link>
                        {f.statut === 'en_cours' && (
                          <button
                            className="btn btn-sm btn-outline-warning me-1"
                            onClick={() => { setErreur(''); setAAnnuler(f) }}
                          >
                            {texte('formation.annulerFormation')}
                          </button>
                        )}
                        <button
                          className="btn btn-sm btn-outline-danger"
                          disabled={!f.supprimable}
                          title={!f.supprimable
                            ? `${f.raison_non_supprimable || texte('formation.nonSupprimable')} — ${texte('formation.nonSupprimable', 'ar')}`
                            : texte('common.supprimer')}
                          onClick={() => ouvrirSuppression(f)}
                        >
                          {texte('common.supprimer')}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPage={setPage} />
        </>
      )}

      <Modal show={!!aSupprimer} onHide={() => !actionEnCours && setASupprimer(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title><Bilingue cle="formation.supprimerTitre" /></Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p><Bilingue cle="formation.supprimerVide" /></p>
          {aSupprimer && nbDonnees(aSupprimer) > 0 && (
            <>
              <div className="alert alert-warning py-2">
                <div>
                  « {aSupprimer.titre} » {texte('formation.supprimerAvecDonnees')}{' '}
                  <strong>{aSupprimer.nb_inscriptions}</strong>{' '}
                  {texte('formation.inscriptionsEtPresences')}{' '}
                  <strong>{aSupprimer.nb_presences}</strong>{' '}
                  {texte('formation.presencesSerontSupprimees')}
                </div>
                <div className="arabe mt-1" dir="rtl" lang="ar">
                  «{aSupprimer.titre}» يحتوي على {aSupprimer.nb_inscriptions} تسجيلات و{aSupprimer.nb_presences} حضور. سيتم حذفها نهائيًا مع التكوين.
                </div>
              </div>
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="suppr-compris"
                  checked={compris}
                  onChange={e => setCompris(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="suppr-compris">
                  <Bilingue cle="formation.jeComprends" />
                </label>
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setASupprimer(null)} disabled={actionEnCours}>
            {texte('common.annuler')}
          </Button>
          <Button
            variant="danger"
            onClick={confirmerSuppression}
            disabled={actionEnCours || (aSupprimer && nbDonnees(aSupprimer) > 0 && !compris)}
          >
            {actionEnCours ? texte('common.chargement') : texte('common.supprimer')}
          </Button>
        </Modal.Footer>
      </Modal>

      <ConfirmModal
        show={!!aAnnuler}
        onHide={() => !actionEnCours && setAAnnuler(null)}
        onConfirm={confirmerAnnulation}
        titre={<Bilingue cle="formation.annulerFormation" />}
        message={<Bilingue cle="formation.confirmerAnnulation" />}
        danger={false}
      />
    </div>
  )
}
